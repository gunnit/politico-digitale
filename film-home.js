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
  let clip, opener;

  function close(restoreFocus = true) {
    if (!clip) return;
    clip.destroy();
    clip = null;
    panel.hidden = true;
    cover.removeAttribute('inert');
    action.setAttribute('aria-expanded', 'false');
    label.textContent = original;
    icon.textContent = '▶';
    if (restoreFocus) opener.focus({preventScroll:true});
  }

  function toggle(event) {
    if (!yt.plainClick(event)) return;
    event.preventDefault();
    if (clip) {
      if (!clip.toggle()) close();
      return;
    }
    opener = event.currentTarget;
    cover.setAttribute('inert', '');
    panel.hidden = false;
    action.setAttribute('aria-expanded', 'true');
    label.textContent = 'Chiudi il film';
    icon.textContent = '×';
    clip = yt.mount(screen, screen.dataset.youtube, 'L’IA non ha cugini · Politico Digitale', {
      onState(state) {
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
  action.setAttribute('aria-expanded', 'false');
  panel.querySelector('button').addEventListener('click', () => close());
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.fullscreenElement) close();
  });
  window.addEventListener('pagehide', () => close(false));
})();
