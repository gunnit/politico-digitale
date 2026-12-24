// No YouTube request before the viewer chooses a video. A regular iframe
// still plays when the optional controls API is blocked by the browser.
(() => {
  const valid = id => /^[A-Za-z0-9_-]{11}$/.test(id || '');
  const plainClick = e => !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented);
  let ready;
  function loadControls() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (!ready) ready = new Promise(resolve => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        resolve(window.YT);
        previous?.();
      };
      const api = document.createElement('script');
      api.referrerPolicy = 'strict-origin-when-cross-origin';
      api.src = 'https://www.youtube.com/iframe_api';
      api.async = true;
      api.onerror = () => resolve(null);
      document.head.append(api);
    });
    return ready;
  }

  function mount(host, id, title, {start = 0, onTime, onState, onError} = {}) {
    if (!host || !valid(id)) return null;
    const frame = document.createElement('iframe');
    const url = new URL('https://www.youtube-nocookie.com/embed/' + id);
    url.search = new URLSearchParams({
      autoplay: '1', playsinline: '1', controls: '1', rel: '0',
      hl: 'it', cc_lang_pref: 'it', cc_load_policy: '1', enablejsapi: '1'
    });
    if (/^https?:$/.test(location.protocol)) url.searchParams.set('origin', location.origin);
    if (start > 0) url.searchParams.set('start', Math.round(start));
    frame.title = 'YouTube · ' + title;
    frame.className = 'youtube-frame';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.src = url.href;
    host.append(frame);

    let controller, player, timer, destroyed = false;
    function tick() {
      if (onTime && player) onTime(player.getCurrentTime());
    }
    function state(value) {
      clearInterval(timer);
      if (destroyed) return;
      if (value === 1 && onTime) timer = setInterval(tick, 300);
      onState?.(value);
    }
    loadControls().then(yt => {
      if (!yt || destroyed || !frame.isConnected) return;
      controller = new yt.Player(frame, {
        host: 'https://www.youtube-nocookie.com',
        events: {
          onReady({target}) {
            if (destroyed) return;
            player = target;
            state(player.getPlayerState());
          },
          onStateChange({data}) { state(data); },
          onError() {
            clearInterval(timer);
            if (!destroyed) onError?.();
          }
        }
      });
    });
    return {
      frame,
      pause() {
        if (!player) return false;
        player.pauseVideo();
        return true;
      },
      toggle() {
        if (!player) return false;
        if ([1, 3].includes(player.getPlayerState())) player.pauseVideo();
        else player.playVideo();
        return true;
      },
      seek(time) {
        if (!player) return false;
        player.seekTo(time, true);
        player.playVideo();
        return true;
      },
      destroy() {
        destroyed = true;
        clearInterval(timer);
        controller?.destroy();
        frame.remove();
      }
    };
  }
  window.PoliticoYouTube = {mount, valid, plainClick};

  function openDetails() {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
  }
  openDetails();
  window.addEventListener('hashchange', openDetails);
  const film = document.querySelector('#film[data-youtube]');
  const play = document.querySelector('.movie .play');
  if (!play || !valid(film?.dataset.youtube)) return;
  const chapters = [...document.querySelectorAll('.chapters a[data-start]')];
  const poster = film.querySelector('img');
  const figure = film.closest('figure');
  const title = document.querySelector('h1')?.textContent.trim() || film.getAttribute('aria-label') || 'Politico Digitale';
  let clip, cue = 0;
  const feedback = document.createElement('span');
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  figure?.querySelector('figcaption')?.prepend(feedback);
  const share = document.querySelector('.share');
  const status = document.querySelector('.copy-status');
  const permalink = share?.href;
  const sourceLink = document.querySelector('.news-actions a[href="#fonti"]');
  if (share && navigator.clipboard?.writeText) {
    share.textContent = 'Copia link edizione';
    share.addEventListener('click', async event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      try {
        await navigator.clipboard.writeText(share.href);
        status.textContent = 'Link copiato';
        setTimeout(() => { status.textContent = ''; }, 2500);
      } catch {
        location.assign(share.href);
      }
    });
  }
  chapters.forEach(link => { link.hash = link.dataset.key; });

  function mark(time) {
    const current = chapters.filter(item => Number(item.dataset.start) <= time + .035).pop();
    if (sourceLink) {
      const hash = current ? '#fonte-' + current.dataset.key : '#fonti';
      if (sourceLink.hash !== hash) sourceLink.hash = hash;
    }
    if (share) {
      const url = permalink + (current ? current.hash : '');
      if (share.href !== url) {
        share.href = url;
        share.textContent = (navigator.clipboard?.writeText ? 'Copia link ' : 'Link ') + (current ? 'notizia' : 'edizione');
      }
    }
    for (const item of chapters) {
      if (item === current) item.setAttribute('aria-current','time');
      else item.removeAttribute('aria-current');
    }
  }

  function reset() {
    clip?.destroy();
    clip = null;
    if (poster) poster.hidden = false;
    play.hidden = false;
    feedback.hidden = true;
  }
  function show(time) {
    cue = time;
    mark(time);
    film.querySelector('.chapter-cover')?.remove();
    feedback.hidden = true;
    if (!clip?.seek(time)) {
      reset();
      if (poster) poster.hidden = true;
      play.hidden = true;
      clip = mount(film, film.dataset.youtube, title, {
        start: cue,
        onTime: chapters.length ? mark : undefined,
        onError() {
          feedback.textContent = 'Riproduzione non disponibile. Apri il video su YouTube.';
          feedback.hidden = false;
        }
      });
    }
    clip.frame.focus({preventScroll:true});
    const rect = film.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) film.scrollIntoView({block:'center'});
  }
  function fromLocation() {
    const time = Number(new URLSearchParams(location.search).get('t'));
    const item = location.hash ? chapters.find(i => i.hash === location.hash)
      : time > 0 && chapters.find(i => Number(i.dataset.start) === time
        || Math.round(Number(i.dataset.start)) === time);
    if (!item && (location.hash || !(time > 0 && Number.isFinite(time)))) return;
    cue = item ? Number(item.dataset.start) : time;
    if (clip) {
      show(cue);
      return;
    }
    mark(cue);
    film.querySelector('.chapter-cover')?.remove();
    const cover = item?.querySelector('img')?.cloneNode();
    if (cover) {
      cover.className = 'chapter-cover';
      cover.loading = 'eager';
      cover.alt = '';
      film.append(cover);
    }
    const center = () => requestAnimationFrame(() => {
      if (!location.hash || location.hash === item?.hash) {
        film.scrollIntoView({block:'center', behavior:'instant'});
      }
    });
    if (document.readyState === 'complete') center();
    else window.addEventListener('load', center, {once:true});
  }
  for (const item of chapters) {
    item.addEventListener('click', event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      const url = new URL(location.href);
      url.searchParams.delete('t');
      url.hash = item.hash;
      history.replaceState(null, '', url);
      show(Number(item.dataset.start));
    });
  }
  play.addEventListener('click', event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    show(cue);
  });
  play.addEventListener('keydown', event => {
    if (event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) play.click();
    }
  });
  film.addEventListener('click', event => {
    if (!clip && plainClick(event)) show(cue);
  });
  film.addEventListener('pd:pause', () => {
    if (clip && !clip.pause()) reset();
  });
  window.addEventListener('pagehide', reset);
  window.addEventListener('hashchange', fromLocation);
  play.hidden = false;
  fromLocation();
})();
