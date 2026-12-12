// The static host may send an entire file for a byte-range request.
// Use a local blob for reliable seeking and keep native controls as a fallback.
(() => {
  const film = document.querySelector('#film');
  const play = document.querySelector('.play');
  if (!film || !play) return;
  const chapters = [...document.querySelectorAll('.chapters a[data-start]')];
  const sources = [...film.querySelectorAll('source')];
  const source = sources.find(item => film.canPlayType(item.type));
  const mp4 = sources.find(item => item.type === 'video/mp4');
  const track = film.querySelector('track');
  let blobUrl, cue = null, failed = false;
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
  function start() {
    clearCover();
    play.hidden = true;
    film.play().catch(() => { if (film.paused) play.hidden = false; });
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

  function fromHash() {
    const item = chapters.find(i => i.hash === location.hash);
    if (item) {
      chapter(item, false);
      if (film.getBoundingClientRect().bottom > innerHeight) film.scrollIntoView({block:'center'});
    }
    const details = document.getElementById(location.hash.slice(1));
    if (details instanceof HTMLDetailsElement) details.open = true;
  }
  for (const item of chapters) {
    item.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      history.replaceState(null, '', item.hash);
      chapter(item, true);
    });
  }
  window.addEventListener('hashchange', fromHash);
  film.addEventListener('loadedmetadata', seek);
  film.addEventListener('canplay', seek);
  film.addEventListener('progress', seek);
  film.addEventListener('timeupdate', () => mark(cue ?? film.currentTime));
  film.addEventListener('play', () => { clearCover(); play.hidden = true; });
  film.addEventListener('seeking', () => {
    const current = chapters.find(i => i.hash === location.hash);
    if (!current || Math.abs(film.currentTime - Number(current.dataset.start)) > .1) clearCover();
  });
  film.addEventListener('ended', () => { play.hidden = false; });
  play.addEventListener('click', start);
  play.hidden = false;
  fromHash();

  function replace(url) {
    const resume = !film.paused && !film.ended;
    const captions = track?.track.mode;
    if (film.currentTime > 0 && cue === null) cue = film.currentTime;
    film.preload = 'auto';
    film.src = url;
    if (captions === 'showing') track.track.mode = captions;
    if (resume) start();
  }

  film.addEventListener('error', () => {
    if (failed || !mp4 || film.src === mp4.src) return;
    failed = true;
    replace(mp4.src);
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  });

  async function loadCopy() {
    if (!source || !window.fetch || !URL.createObjectURL) return;
    try {
      const response = await fetch(source.src);
      if (!response.ok) return;
      const file = await response.blob();
      if (failed || !file.size || film.ended) return;
      blobUrl = URL.createObjectURL(file.slice(0, file.size, source.type.split(';')[0]));
      replace(blobUrl);
    } catch { /* Native sources and the MP4 link remain available. */ }
  }
  loadCopy();
})();
