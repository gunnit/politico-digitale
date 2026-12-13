// Keep preload="none" until a gesture. The browser streams the chosen source
// and requests byte ranges for seeks, including links to individual stories.
(() => {
  const film = document.querySelector('#film');
  const play = document.querySelector('.play');
  if (!film || !play) return;
  const chapters = [...document.querySelectorAll('.chapters a[data-start]')];
  const sources = [...film.querySelectorAll('source')];
  const track = film.querySelector('track');
  let cue = null, requested = false;
  const feedback = document.createElement('span');
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  film.closest('figure')?.querySelector('figcaption')?.prepend(feedback);
  function message(text) {
    feedback.hidden = !text;
    feedback.textContent = text;
  }
  const share = document.querySelector('.share');
  const status = document.querySelector('.copy-status');
  const permalink = share?.href;
  const cc = document.querySelector('.cc');
  if (cc && track?.track) {
    cc.hidden = false;
    const sync = () => cc.setAttribute('aria-pressed', String(track.track.mode === 'showing'));
    cc.addEventListener('click', () => {
      track.track.mode = track.track.mode === 'showing' ? 'disabled' : 'showing';
      sync();
    });
    film.textTracks.addEventListener('change', sync);
    sync();
  }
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

  function seek() {
    if (cue === null || film.readyState < 1) return;
    if (film.seekable.length && film.seekable.end(film.seekable.length - 1) >= cue) {
      film.currentTime = cue;
      cue = null;
    }
  }

  function clearCover() {
    document.querySelector('.chapter-cover')?.remove();
  }
  function unavailable() {
    message('Video non disponibile. Prova il link per scaricare il file MP4.');
  }

  function start() {
    requested = true;
    film.controls = true;
    if (document.activeElement === play) film.focus({preventScroll: true});
    play.hidden = true;
    // Before metadata, currentTime sets the initial position. Keep the cue
    // until the media becomes seekable in case the browser resets it on load.
    if (cue !== null && !film.readyState) film.currentTime = cue;
    if (film.readyState < 3) message('Caricamento del video…');
    film.play()?.catch(error => {
      if (error.name === 'AbortError') return; // A pause or source change.
      if (film.paused) play.hidden = false;
      if (error.name === 'NotAllowedError') message('Video pronto. Premi Riproduci.');
      else unavailable();
    });
  }

  function chapter(item, autoplay) {
    cue = Number(item.dataset.start);
    mark(cue);
    seek();
    clearCover();
    if (!autoplay && film.paused) {
      const cover = item.querySelector('img').cloneNode();
      cover.className = 'chapter-cover';
      film.after(cover);
      play.hidden = false;
    }
    if (autoplay) {
      start();
      const rect = film.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > innerHeight) film.scrollIntoView({block:'center'});
    }
  }

  function fromLocation() {
    const time = new URLSearchParams(location.search).get('t');
    const item = location.hash ? chapters.find(i => i.hash === location.hash)
      : time && chapters.find(i => Number(i.dataset.start) === Number(time)
        || Math.round(Number(i.dataset.start)) === Number(time));
    if (item) {
      chapter(item, false);
      // A native fragment targets the chapter link, below the player on mobile.
      // Wait until initial fragment navigation has finished before centering.
      const center = () => requestAnimationFrame(() => {
        if (!location.hash || location.hash === item.hash) {
          film.scrollIntoView({block:'center', behavior:'instant'});
        }
      });
      if (document.readyState === 'complete') center();
      else window.addEventListener('load', center, {once:true});
    }
    const details = document.getElementById(location.hash.slice(1));
    if (details instanceof HTMLDetailsElement) details.open = true;
  }
  for (const item of chapters) {
    item.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      const url = new URL(location.href);
      url.searchParams.delete('t');
      url.hash = item.hash;
      history.replaceState(null, '', url);
      chapter(item, true);
    });
  }
  window.addEventListener('hashchange', fromLocation);
  film.addEventListener('loadedmetadata', seek);
  film.addEventListener('canplay', seek);
  film.addEventListener('progress', seek);
  film.addEventListener('timeupdate', () => mark(cue ?? film.currentTime));
  film.addEventListener('play', () => { requested = true; clearCover(); play.hidden = true; });
  film.addEventListener('playing', () => message(''));
  film.addEventListener('pause', () => { if (!film.error) message(''); });
  film.addEventListener('seeking', () => {
    const current = chapters.find(i => i.hash === location.hash);
    if (!current || Math.abs(film.currentTime - Number(current.dataset.start)) > .1) clearCover();
  });
  film.addEventListener('ended', () => { play.hidden = false; });
  // Browsers try <source> elements in order before playback. A decode or
  // network failure after playback starts needs an explicit retry.
  sources.at(-1)?.addEventListener('error', unavailable);
  film.addEventListener('error', () => {
    if (!requested) return;
    const backup = sources.find(item => item.src !== film.currentSrc);
    if (!backup || film.src) {
      unavailable();
      return;
    }
    if (film.currentTime > 0 && cue === null) cue = film.currentTime;
    const captions = track?.track.mode;
    film.src = backup.src;
    if (captions === 'showing') track.track.mode = captions;
    start();
  });

  play.addEventListener('click', start);
  play.hidden = false;
  fromLocation();
  // Leave native controls intact when JavaScript is disabled.
  film.controls = false;
  film.addEventListener('click', () => { if (!film.controls) start(); });
})();
