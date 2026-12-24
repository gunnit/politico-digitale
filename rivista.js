(() => {
  'use strict';
  const header = document.querySelector('.pd-masthead');
  if (header) {
    const menu = header.querySelector('#menu-edizione');
    const links = header.querySelector('#sezioni');
    const toggle = active => {
      links.classList.toggle('open', active);
      menu.setAttribute('aria-expanded', String(active));
    };
    menu.hidden = false;
    menu.addEventListener('click', () => toggle(!links.classList.contains('open')));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && links.classList.contains('open')) {
        toggle(false);
        menu.focus();
      }
    });
    document.addEventListener('click', event => {
      if (!header.contains(event.target) || links.contains(event.target)) toggle(false);
    });
    header.addEventListener('focusout', event => {
      if (event.relatedTarget && !header.contains(event.relatedTarget)) toggle(false);
    });
    matchMedia('(max-width:750px)').addEventListener('change', () => toggle(false));
  }

  // Highlight only the chapter currently being read. Anchor links work independently.
  const chapters = Array.from(document.querySelectorAll('#nido .contents a[href^="#"]'),
    anchor => ({anchor, chapter: document.getElementById(anchor.hash.slice(1))}))
    .filter(entry => entry.chapter);
  if (!chapters.length) return;
  // Read the displayed whole-euro estimate. Keep the shared cost model as the only source.
  const cost = document.getElementById('totalCost');
  if (cost) {
    const cap = 25_000_000;
    const format = new Intl.NumberFormat('it-IT', {useGrouping:'always'});
    const fill = document.querySelector('.capienza span');
    const note = document.getElementById('margine');
    function drawBudget() {
      const digits = cost.textContent.replace(/[^0-9]/g, '');
      if (!digits) return;
      const amount = Number(digits);
      const available = cap - amount;
      fill.style.width = Math.min(100, 100 * amount / cap) + '%';
      note.textContent = available >= 0
        ? format.format(available) + ' € sotto il limite proposto di 25 milioni.'
        : format.format(-available) + ' € oltre il limite proposto di 25 milioni.';
    }
    new MutationObserver(drawBudget).observe(cost, {childList:true, characterData:true, subtree:true});
    drawBudget();
  }

  let active = null;
  let scheduled = false;
  function updateIndex() {
    scheduled = false;
    const line = Math.min(220, innerHeight * .32);
    let current = null;
    for (const {anchor, chapter} of chapters) {
      const rect = chapter.getBoundingClientRect();
      if (rect.top <= line && rect.bottom > line) current = anchor;
    }
    if (current !== active) {
      active?.removeAttribute('aria-current');
      current?.setAttribute('aria-current', 'location');
      active = current;
    }
  }
  function requestUpdate() {
    if (!scheduled) requestAnimationFrame(updateIndex);
    scheduled = true;
  }
  addEventListener('scroll', requestUpdate, {passive:true});
  addEventListener('resize', requestUpdate);
  addEventListener('load', requestUpdate);
  updateIndex();
})();
