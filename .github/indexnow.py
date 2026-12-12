"""Verifica la pubblicazione e notifica a IndexNow le modifiche editoriali."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

DIST = Path(__file__).resolve().parents[1]
HOST = 'politicodigitale.eu'
BASE = f'https://{HOST}/'
ENDPOINT = 'https://api.indexnow.org/indexnow'


def request(req):
    try:
        return urlopen(req, timeout=30)
    except HTTPError as err:
        err.close()
        raise


def fetch(url, mime):
    with request(Request(url, headers={'Cache-Control': 'no-cache'})) as reply:
        if reply.status != 200 or reply.url != url or reply.headers.get_content_type() not in mime.split('|'):
            raise ValueError('Risposta HTTP non valida')
        if 'noindex' in reply.headers.get('X-Robots-Tag', '').lower():
            raise ValueError('Risorsa esclusa dai motori di ricerca')
        return reply.read().decode('utf-8').replace('\r\n', '\n')


def editorial(text):
    # Mantieni compatibili le impronte delle ricevute precedenti. Menu e banner sono esclusi.
    main = text.split('<main ', 1)[1].split('</main>', 1)[0].split('<nav class="archive"', 1)[0]
    meta = re.findall(r'<title>.*?</title>|<meta name="description"[^>]+>|<link rel="canonical"[^>]+>|<script type="application/ld\+json">.*?</script>', text, re.S)
    return hashlib.sha256((''.join(meta) + main.strip()).encode()).hexdigest()


def route(url):
    slug = url.removeprefix(BASE)
    if not url.startswith(BASE) or not re.fullmatch('[a-z0-9-]*', slug) or slug in ('privacy', 'notizie', 'index'):
        raise ValueError('URL non ammesso nella sitemap o nella ricevuta')
    return slug or 'index'


def verify_live(key, xml, documents, removed):
    if fetch(BASE + key + '.txt', 'text/plain') != key:
        raise ValueError('Chiave IndexNow diversa sul sito pubblico')
    if fetch(BASE + 'sitemap.xml', 'application/xml|text/xml') != xml:
        raise ValueError('Sitemap diversa da quella pubblicata')
    for url, html in documents.items():
        if fetch(url, 'text/html') != html:
            raise ValueError(f'La versione pubblicata è diversa per {url}')
    for url in removed:
        try:
            fetch(url, 'text/html')
        except HTTPError as err:
            if err.url != url or err.code not in (404, 410):
                raise
        else:
            raise ValueError(f'URL rimosso dalla sitemap ma ancora raggiungibile: {url}')


def report(message):
    print(message, flush=True)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as summary:
            print(message, file=summary, end='\n\n')


def superseded():
    """Un push più recente verrà gestito dalla prossima esecuzione in coda."""
    head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=DIST, text=True).strip()
    latest = subprocess.check_output(['git', 'ls-remote', '--exit-code', 'origin', 'refs/heads/main'],
                                     cwd=DIST, text=True).split()[0]
    return head != latest


def run(state, send=False, wait=0):
    if (DIST / 'CNAME').read_text('utf-8').strip() != HOST:
        raise ValueError('Dominio inatteso')
    keyfile, = [p for p in DIST.glob('*.txt') if re.fullmatch('[a-f0-9]{32}', p.stem)]
    key = keyfile.stem
    if keyfile.read_text('utf-8') != key:
        raise ValueError('Chiave IndexNow locale non valida')
    # In assenza dello storico interrompi il lavoro, per evitare un nuovo invio completo.
    receipt = json.loads(state.read_text('utf-8'))
    previous = receipt['pages']
    if receipt['http'] not in (200, 202) or not previous or not isinstance(previous, dict):
        raise ValueError('Ricevuta IndexNow non valida')
    for url, digest in previous.items():
        route(url)
        if not re.fullmatch('[a-f0-9]{64}', digest):
            raise ValueError('Impronta non valida nella ricevuta')
    xml = (DIST / 'sitemap.xml').read_text('utf-8')
    urls = [e.text for e in ET.fromstring(xml).findall('{*}url/{*}loc')]
    if BASE not in urls or len(set(urls)) != len(urls) or len(urls) > 10000:
        raise ValueError('Numero o elenco di URL non valido')
    documents = {}
    for url in urls:
        html = (DIST / (route(url) + '.html')).read_text('utf-8')
        if f'<link rel="canonical" href="{url}">' not in html or 'noindex' in html.lower():
            raise ValueError(f'Pagina non canonica o esclusa {url}')
        documents[url] = html
    pages = {url: editorial(html) for url, html in documents.items()}
    removed = sorted(previous.keys() - pages.keys())
    changed = [url for url in urls if previous.get(url) != pages[url]] + removed
    if len(changed) > 10000:
        raise ValueError('Troppi URL per un singolo invio')

    # GitHub Pages può essere ancora in fase di pubblicazione. Riprova solo le letture.
    deadline = time.monotonic() + wait
    while True:
        try:
            verify_live(key, xml, documents, removed)
            break
        except (ValueError, URLError, TimeoutError) as err:
            if time.monotonic() >= deadline:
                raise
            if os.environ.get('GITHUB_ACTIONS') and superseded():
                report('Pubblicazione superata da una versione più recente. Nessun invio.')
                return
            print(f'Attendo la pubblicazione ({err}).', flush=True)
            time.sleep(15)
    report(f'Chiave e sitemap verificate. Pagine controllate {len(pages)}. URL da notificare {len(changed)}.'
           + ''.join(f'\n- {url}' for url in changed))
    if not send or not changed:
        return
    if wait and os.environ.get('GITHUB_ACTIONS') and superseded():
        report('Pubblicazione superata da una versione più recente. Nessun invio.')
        return
    payload = {'host': HOST, 'key': key, 'keyLocation': BASE + key + '.txt', 'urlList': changed}
    req = Request(ENDPOINT, json.dumps(payload).encode(), {'Content-Type': 'application/json; charset=utf-8'})
    with request(req) as reply:
        if reply.status not in (200, 202) or reply.url != ENDPOINT:
            raise ValueError(f'Risposta IndexNow inattesa (HTTP {reply.status})')
        result = {'at': datetime.now(timezone.utc).isoformat(), 'http': reply.status,
                  'urls': changed, 'pages': pages}
    tmp = state.with_suffix('.tmp')
    tmp.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    tmp.replace(state)
    report('IndexNow HTTP 200 · Ricevuto' if result['http'] == 200 else 'IndexNow HTTP 202 · Verifica chiave in corso')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--state', type=Path, required=True, help='Ultima ricevuta IndexNow')
    parser.add_argument('--invia', action='store_true', help='Invia dopo la verifica della versione pubblicata')
    parser.add_argument('--wait', type=int, default=0, help='Attesa massima per GitHub Pages in secondi')
    args = parser.parse_args()
    run(args.state, args.invia, args.wait)
