// Both links keep their normal destinations without JavaScript.
(() => {
  const action = document.querySelector('#guarda-film');
  const cover = document.querySelector('.hero-cover');
  const panel = document.querySelector('#film-in-pagina');
  const screen = panel?.querySelector('.hero-screen');
  const yt = window.PoliticoYouTube;
  if (!action || !cover || !yt?.valid(screen?.dataset.youtube)) return;
  const label = action.querySelector('.film-label');
  const icon = action.querySelector('.play-icon');
  const original = label.textContent;
  const status = panel.querySelector('[role="status"]');
  let clip, opener, failed = false;

  function expand(value) {
    for (const trigger of [action, cover]) trigger.setAttribute('aria-expanded', String(value));
  }

  function close(restoreFocus = true) {
    if (!clip) return;
    clip.destroy();
    clip = null;
    failed = false;
    if (status) status.hidden = true;
    panel.hidden = true;
    cover.removeAttribute('inert');
    expand(false);
    label.textContent = original;
    icon.textContent = '▶';
    if (restoreFocus) opener.focus({preventScroll:true});
  }

  function toggle(event) {
    if (!yt.plainClick(event)) return;
    event.preventDefault();
    if (clip) {
      if (failed || !clip.toggle()) close();
      return;
    }
    opener = event.currentTarget;
    cover.setAttribute('inert', '');
    panel.hidden = false;
    expand(true);
    label.textContent = 'Chiudi il film';
    icon.textContent = '×';
    clip = yt.mount(screen, screen.dataset.youtube, 'L’IA non ha cugini · Politico Digitale', {
      onError() {
        failed = true;
        if (status) status.hidden = false;
        label.textContent = 'Chiudi il film';
        icon.textContent = '×';
      },
      onState(state) {
        if (failed) return;
        const playing = state === 1 || state === 3;
        icon.textContent = playing ? '⏸︎' : '▶';
        label.textContent = playing ? 'Pausa' : state === 0 ? 'Riguarda il film' :
          state === 2 ? 'Riprendi il film' : 'Guarda il film';
      }
    });
    clip.frame.focus({preventScroll:true});
    const rect = panel.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) panel.scrollIntoView({block:'center'});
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
  expand(false);
  panel.querySelector('button').addEventListener('click', () => close());
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.fullscreenElement) close();
  });
  window.addEventListener('pagehide', () => close(false));
})();
