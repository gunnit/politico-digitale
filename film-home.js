// Both links still lead to the episode without JavaScript or on a modified click.
(() => {
  const action = document.querySelector('#guarda-film');
  const cover = document.querySelector('.hero-cover');
  const panel = document.querySelector('#film-in-pagina');
  if (!action || !cover || !panel) return;
  const screen = panel.querySelector('.hero-screen');
  const message = panel.querySelector('[role="status"]');
  const label = action.querySelector('.film-label');
  const icon = action.querySelector('.play-icon');
  const original = label.textContent;
  let film, opener;

  function sync() {
    icon.textContent = !film || film.paused ? '▶' : '⏸︎';
    if (!film) label.textContent = original;
    else if (!message.hidden) label.textContent = 'Apri l’episodio';
    else if (film.ended) label.textContent = 'Riguarda l’episodio';
    else label.textContent = film.paused ? 'Riprendi l’episodio' : 'Pausa';
  }

  function close() {
    if (!film) return;
    film.pause();
    screen.replaceChildren();
    film.removeAttribute('src');
    film.replaceChildren();
    film.load();
    film = null;
    panel.hidden = true;
    cover.removeAttribute('inert');
    action.setAttribute('aria-expanded', 'false');
    sync();
    opener.focus();
  }

  function play() {
    const video = film;
    video.play()?.catch(error => {
      if (video !== film || error.name === 'AbortError') return;
      if (error.name !== 'NotAllowedError') message.hidden = false;
      sync();
    });
  }

  function toggle(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    if (film) {
      if (!message.hidden) {
        location.assign(action.href);
      } else if (film.paused) play();
      else film.pause();
      return;
    }

    opener = event.currentTarget;
    const video = document.createElement('video');
    film = video;
    video.setAttribute('aria-label', 'Cinque minuti · Racconti illustrati');
    video.controls = true;
    video.playsInline = true;
    video.tabIndex = 0;
    const poster = cover.querySelector('img');
    video.poster = poster.currentSrc || poster.src;
    // Create sources only after an explicit play gesture.
    for (const format of ['mp4', 'webm']) {
      const source = document.createElement('source');
      source.type = format === 'webm' ? 'video/webm; codecs="vp9, opus"' : 'video/mp4';
      source.src = screen.dataset[format];
      if (format === 'webm') source.addEventListener('error', unavailable);
      video.append(source);
    }
    const captions = document.createElement('track');
    captions.kind = 'captions';
    captions.srclang = 'it';
    captions.label = 'Italiano';
    captions.src = screen.dataset.captions;
    video.append(captions);
    function unavailable() {
      if (film === video) {
        message.hidden = false;
        sync();
      }
    }
    video.addEventListener('error', () => {
      if (film !== video) return;
      const backup = video.querySelector('source:last-of-type');
      if (!backup || video.src || video.currentSrc === backup.src) return unavailable();
      const t = video.currentTime;
      video.src = backup.src;
      if (t) video.currentTime = t;
      play();
    });
    for (const type of ['play', 'pause', 'ended']) video.addEventListener(type, sync);
    message.hidden = true;
    cover.setAttribute('inert', '');
    panel.hidden = false;
    action.setAttribute('aria-expanded', 'true');
    screen.append(video);
    play();
    video.focus({preventScroll: true});
    const rect = panel.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) panel.scrollIntoView({block: 'center'});
  }

  for (const trigger of [action, cover]) {
    trigger.setAttribute('role', 'button');
    trigger.setAttribute('aria-controls', panel.id);
    trigger.addEventListener('click', toggle);
    trigger.addEventListener('keydown', event => {
      if (event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) trigger.click();
      }
    });
  }
  action.setAttribute('aria-expanded', 'false');
  panel.querySelector('button').addEventListener('click', close);
  document.querySelector('#inizio').addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.fullscreenElement) close();
  });
  window.addEventListener('pagehide', () => film?.pause());
})();
