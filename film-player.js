// The host returns whole files for range requests. Fetch one seekable copy
// on the first play gesture. Links and previews alone never start a download.
(() => {
  const film = document.querySelector('#film');
  const play = document.querySelector('.play');
  if (!film || !play) return;
  const chapters = [...document.querySelectorAll('.chapters a[data-start]')];
  const sources = [...film.querySelectorAll('source')];
  const source = sources.find(item => film.canPlayType(item.type));
  const mp4 = sources.find(item => item.type === 'video/mp4');
  const track = film.querySelector('track');
  let blobUrl, cue = null, loading = false, requested = false;
  const canCache = source && window.fetch && URL.createObjectURL;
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
  function setSource(url) {
    const captions = track?.track.mode;
    film.src = url;
    film.preload = 'auto';
    if (captions === 'showing') track.track.mode = captions;
  }

  function playNow() {
    message('');
    play.hidden = true;
    film.play()?.catch(error => {
      if (film.paused) play.hidden = false;
      // Some mobile browsers require another gesture after an async fetch.
      if (error.name === 'NotAllowedError') message('Video pronto. Premi Riproduci.');
    });
  }

  async function start() {
    if (loading) return;
    const firstPlay = !requested;
    requested = true;
    if (firstPlay && canCache && !film.controls) {
      loading = true;
      play.setAttribute('aria-busy', 'true');
      const icon = play.firstElementChild;
      play.textContent = '…';
      message('Caricamento del video…');
      try {
        const options = window.AbortSignal?.timeout ? {signal: AbortSignal.timeout(45000)} : {};
        const response = await fetch(source.src, options);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const file = await response.blob();
        if (!file.size) throw new Error('Video vuoto');
        blobUrl = URL.createObjectURL(file.slice(0, file.size, source.type.split(';')[0]));
        setSource(blobUrl);
      } catch {
        // Leave the HTML <source> list intact for native playback.
      } finally {
        film.controls = true;
        loading = false;
        play.removeAttribute('aria-busy');
        play.textContent = '';
        play.append(icon);
      }
    }
    playNow();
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
  film.addEventListener('play', () => { requested = true; clearCover(); message(''); play.hidden = true; });
  film.addEventListener('seeking', () => {
    const current = chapters.find(i => i.hash === location.hash);
    if (!current || Math.abs(film.currentTime - Number(current.dataset.start)) > .1) clearCover();
  });
  film.addEventListener('ended', () => { play.hidden = false; });
  film.addEventListener('error', () => {
    if (!requested) return;
    if (!mp4 || film.src === mp4.src || film.currentSrc === mp4.src) {
      message('Video non disponibile. Prova il link per scaricare il file MP4.');
      return;
    }
    if (film.currentTime > 0 && cue === null) cue = film.currentTime;
    setSource(mp4.src);
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    playNow();
  });

  play.addEventListener('click', start);
  play.hidden = false;
  fromLocation();
  // Avoid starting the native download in parallel with the blob request.
  // Without JS or blob support, keep the original controls and sources.
  if (canCache) {
    film.controls = false;
    film.addEventListener('click', () => { if (!film.controls) start(); });
  }
})();
