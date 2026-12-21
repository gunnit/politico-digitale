// Nessun tag Google, cookie di misura o ping senza una scelta affermativa valida.
(() => {
  'use strict';
  const {id, host} = document.currentScript.dataset;
  const dialog = document.getElementById('consenso');
  const canonical = document.querySelector('link[rel="canonical"]').href;
  const storageKey = 'pd-consenso-v1';
  const maxAge = 184 * 86400000;
  const live = location.hostname === host && location.origin === 'https://' + host &&
    canonical.startsWith(location.origin + '/') && /^G-[A-Z0-9]+$/.test(id);
  const privacy = /\/(?:privacy|contatti)(?:\.html)?$/.test(canonical);
  const openers = document.querySelectorAll('[data-consenso-apri]');
  const disabled = 'ga-disable-' + id;
  let active = false;
  window[disabled] = true;

  function read() {
    try {
      const row = JSON.parse(localStorage.getItem(storageKey));
      if (row && typeof row.yes === 'boolean' && Number.isSafeInteger(row.at) &&
          row.at <= Date.now() && Date.now() - row.at < maxAge) return row;
      if (row) localStorage.removeItem(storageKey);
    } catch { /* Una preferenza illeggibile non autorizza statistiche. */ }
    return null;
  }

  function clearCookies() {
    if (!live) return;
    try {
      for (const name of ['_ga', '_ga_' + id.slice(2)]) {
        const empty = name + '=; Path=/; Max-Age=0; Secure; SameSite=Lax';
        document.cookie = empty;
        document.cookie = empty + '; Domain=' + host;
      }
    } catch { /* Il browser può bloccare la scrittura. */ }
  }

  // Solo dopo il consenso. Invia due etichette fisse, mai il testo del link.
  function acquisition() {
    const platforms = [
      ['youtube', 'video', ['youtube.com', 'youtu.be', 'youtube-nocookie.com'], ['yt']],
      ['tiktok', 'video', ['tiktok.com']],
      ['instagram', 'social', ['instagram.com', 'instagr.am'], ['ig']],
      ['facebook', 'social', ['facebook.com', 'fb.com', 'fb.me', 'messenger.com'], ['fb']],
      ['x', 'social', ['x.com', 'twitter.com', 't.co'], ['twitter']],
      ['linkedin', 'social', ['linkedin.com', 'lnkd.in']],
      ['threads', 'social', ['threads.net', 'threads.com']],
      ['bluesky', 'social', ['bsky.app', 'bsky.social'], ['bsky']],
      ['mastodon', 'social', ['mastodon.social']],
      ['reddit', 'social', ['reddit.com', 'redd.it']],
      ['pinterest', 'social', ['pinterest.com', 'pinterest.it', 'pin.it']],
      ['telegram', 'social', ['telegram.org', 't.me']],
      ['whatsapp', 'social', ['whatsapp.com', 'wa.me']],
      ['nostr', 'social', ['primal.net', 'nostr.com', 'njump.me', 'snort.social']]
    ];
    const tags = new URLSearchParams(location.search).getAll('utm_source');
    const tag = tags.length === 1 ? tags[0].trim().toLowerCase() : '';
    // Il link della redazione funziona anche quando l'app nasconde il referrer.
    let match = platforms.find(([source, , domains, aliases]) =>
      tag === source || aliases?.includes(tag) || domains.includes(tag));
    if (!match && document.referrer) {
      try {
        const ref = new URL(document.referrer);
        if (ref.protocol === 'https:' || ref.protocol === 'http:') {
          match = platforms.find(([, , domains]) => domains.some(domain =>
            ref.hostname === domain || ref.hostname.endsWith('.' + domain)));
        }
      } catch { /* Una provenienza illeggibile non impedisce il conteggio. */ }
    }
    return match ? {campaign_source: match[0], campaign_medium: match[1]} : {};
  }

  function enable() {
    if (active || !live || privacy || !read()?.yes) return;
    active = true;
    window[disabled] = false;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    gtag('consent', 'update', {analytics_storage: 'granted'});
    gtag('set', 'ads_data_redaction', true);
    // Il contenitore può inizializzare lo stream già al comando "js".
    // Applica gli stessi limiti anche alla prima visualizzazione automatica.
    const settings = {
      ...acquisition(),
      send_page_view: true, page_location: canonical, page_referrer: '',
      page_title: 'Politico Digitale', ignore_referrer: true,
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_domain: host, cookie_path: '/', cookie_expires: 90 * 86400,
      cookie_update: false, cookie_flags: 'SameSite=Lax;Secure'
    };
    gtag('set', settings);
    gtag('js', new Date());
    gtag('config', id, settings);
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }

  function disable() {
    window[disabled] = true;
    clearCookies();
    // Scarica il tag già attivo, anche dopo una revoca da un’altra scheda.
    if (active) location.reload();
  }

  function show() {
    const note = document.getElementById('consenso-stato');
    const row = read();
    note.textContent = row?.yes ? 'Statistiche autorizzate. Puoi revocare il consenso con «Rifiuta statistiche».' :
      row ? 'Statistiche disattivate.' : 'Statistiche disattivate fino al tuo consenso.';
    if (!dialog.open) dialog.showModal();
  }

  function choose(yes) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({yes, at: Date.now()}));
    } catch {
      try { localStorage.removeItem(storageKey); } catch { /* memoria bloccata */ }
    }
    dialog.close();
    if (yes && read()?.yes) enable();
    else disable();
  }

  if (!dialog || typeof dialog.showModal !== 'function') return;
  for (const opener of openers) {
    opener.hidden = false;
    opener.addEventListener('click', show);
  }
  document.getElementById('consenso-si').addEventListener('click', () => choose(true));
  document.getElementById('consenso-no').addEventListener('click', () => choose(false));
  const dismiss = () => read() ? dialog.close() : choose(false);
  document.getElementById('consenso-chiudi')?.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });

  function reconcile() {
    const row = read();
    if (row) {
      if (dialog.open) dialog.close();
      if (row.yes) enable();
      else disable();
    } else {
      disable();
      if (!privacy) show();
    }
  }
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) reconcile();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) reconcile(); });
  document.addEventListener('visibilitychange', () => {
    if (active && !read()?.yes) disable();
  });
  reconcile();
})();
