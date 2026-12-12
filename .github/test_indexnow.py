"""Prove di pubblicazione e invio senza richieste di rete."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError
from urllib.parse import urlsplit

import indexnow

BASE = indexnow.BASE
TEMI = BASE + 'temi'
KEY = 'a' * 32


class TestIndexNow(unittest.TestCase):
    def setUp(self):
        output = patch.object(indexnow, 'report')
        output.start()
        self.addCleanup(output.stop)
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dist = Path(tmp.name)
        self.state = self.dist / 'ricevuta.json'
        self.live = {}
        self.scrivi('CNAME', urlsplit(BASE).hostname)
        self.scrivi(KEY + '.txt', KEY)
        self.sitemap(BASE, TEMI)
        for url, file in [(BASE, 'index.html'), (TEMI, 'temi.html')]:
            self.scrivi(file, f'<link rel="canonical" href="{url}"><main id="test">Prima</main>', url)
        self.pages = {url: indexnow.editorial(self.live[url]) for url in (BASE, TEMI)}
        self.ricevuta()
        self.post = MagicMock()
        self.reply = self.post.return_value.__enter__.return_value
        self.reply.url = indexnow.ENDPOINT
        self.reply.status = 200

    def scrivi(self, file, text, url=None):
        (self.dist / file).write_text(text, encoding='utf-8')
        self.live[url or BASE + file] = text

    def sitemap(self, *urls):
        entries = ''.join(f'<url><loc>{url}</loc></url>' for url in urls)
        self.scrivi('sitemap.xml', f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{entries}</urlset>')

    def ricevuta(self):
        data = dict(at='2026-12-12T10:00:00+00:00', http=200, urls=[], pages=self.pages)
        self.state.write_text(json.dumps(data), encoding='utf-8')
        self.original = self.state.read_bytes()

    def verifica(self, send=True, wait=0):
        def fetch(url, mime):
            value = self.live[url]  # Qualunque URL inatteso fa fallire la prova.
            if isinstance(value, HTTPError):
                raise value
            return value

        with patch.object(indexnow, 'DIST', self.dist), patch.object(indexnow, 'fetch', fetch), \
                patch.object(indexnow, 'urlopen', self.post):
            indexnow.run(self.state, send=send, wait=wait)

    def rifiuta(self):
        with self.assertRaises((ValueError, HTTPError)):
            self.verifica()
        self.post.assert_not_called()
        self.assertEqual(self.state.read_bytes(), self.original)

    def test_nessuna_modifica(self):
        self.verifica()
        self.post.assert_not_called()
        self.assertEqual(self.state.read_bytes(), self.original)

    def test_senza_storico_non_ripete_invii(self):
        self.pages.clear()
        self.ricevuta()
        self.rifiuta()
        self.state.unlink()
        with self.assertRaises(FileNotFoundError):
            self.verifica()
        self.post.assert_not_called()

    def test_solo_menu_non_richiede_invio(self):
        self.scrivi('index.html', '<header>Menu nuovo</header>' + self.live[BASE], BASE)
        self.verifica()
        self.post.assert_not_called()

    def test_pagina_nuova(self):
        del self.pages[TEMI]
        self.ricevuta()
        self.verifica()
        self.assertEqual(json.loads(self.post.call_args.args[0].data)['urlList'], [TEMI])
        self.assertEqual(json.loads(self.state.read_bytes())['pages'][TEMI], indexnow.editorial(self.live[TEMI]))

    def test_solo_pagina_modificata(self):
        self.scrivi('temi.html', self.live[TEMI].replace('Prima', 'Dopo'), TEMI)
        self.verifica(send=False)
        self.post.assert_not_called()
        self.assertEqual(self.state.read_bytes(), self.original)
        self.reply.status = 202
        self.verifica()
        request = self.post.call_args.args[0]
        self.assertEqual((request.full_url, request.get_method()), (indexnow.ENDPOINT, 'POST'))
        self.assertEqual(json.loads(request.data), dict(host=urlsplit(BASE).hostname,
                         key=KEY, keyLocation=BASE + KEY + '.txt', urlList=[TEMI]))
        self.assertEqual(json.loads(self.state.read_bytes())['http'], 202)
        self.verifica()
        self.post.assert_called_once()

    def test_url_non_ammessi(self):
        for url in ('https://example.org/', BASE + '../altro', BASE + 'privacy', BASE + 'notizie'):
            with self.subTest(url=url):
                self.sitemap(BASE, TEMI, url)
                self.rifiuta()
                self.sitemap(BASE, TEMI)
                self.pages[url] = self.pages[BASE]
                self.ricevuta()
                self.rifiuta()
                del self.pages[url]
                self.ricevuta()

    def test_pagina_pubblica_non_aggiornata(self):
        self.live[TEMI] = self.live[TEMI].replace('Prima', 'Vecchia')
        self.rifiuta()

    def test_chiave_e_sitemap_non_allineate(self):
        for url in (BASE + KEY + '.txt', BASE + 'sitemap.xml'):
            with self.subTest(url=url), patch.dict(self.live, {url: 'versione precedente'}):
                self.rifiuta()

    def test_noindex_e_canonica_errata(self):
        original = self.live[TEMI]
        for html in ('<meta name="robots" content="NOINDEX">' + original, original.replace(TEMI, BASE)):
            self.scrivi('temi.html', html, TEMI)
            self.rifiuta()

    def test_attesa_pubblicazione(self):
        old = self.live[TEMI]
        self.scrivi('temi.html', old.replace('Prima', 'Dopo'), TEMI)
        published = self.live[TEMI]
        self.live[TEMI] = old
        with patch.object(indexnow.time, 'sleep', side_effect=lambda _: self.live.update({TEMI: published})), \
                patch.object(indexnow, 'superseded', return_value=False):
            self.verifica(wait=60)
        self.post.assert_called_once()

    def test_versione_superata(self):
        del self.pages[TEMI]
        self.ricevuta()
        with patch.dict(indexnow.os.environ, GITHUB_ACTIONS='true'), \
                patch.object(indexnow, 'superseded', return_value=True):
            self.verifica(wait=60)
        self.post.assert_not_called()
        self.assertEqual(self.state.read_bytes(), self.original)

    def test_rimozione_solo_se_confermata(self):
        self.sitemap(BASE)
        self.rifiuta()
        with HTTPError(TEMI, 503, 'Non disponibile', {}, None) as error:
            self.live[TEMI] = error
            self.rifiuta()
        for code in (404, 410):
            with self.subTest(code=code), HTTPError(TEMI, code, 'Rimosso', {}, None) as error:
                self.ricevuta()
                self.live[TEMI] = error
                self.post.reset_mock()
                self.verifica()
                self.post.assert_called_once()
                self.assertEqual(json.loads(self.post.call_args.args[0].data)['urlList'], [TEMI])
                self.assertEqual(json.loads(self.state.read_bytes())['pages'], {BASE: self.pages[BASE]})

    def test_invio_fallito_conserva_ricevuta(self):
        del self.pages[TEMI]
        self.ricevuta()
        self.post.side_effect = HTTPError(indexnow.ENDPOINT, 429, 'Riprova', {}, None)
        with self.assertRaises(HTTPError):
            self.verifica()
        self.post.assert_called_once()
        self.assertEqual(self.state.read_bytes(), self.original)
