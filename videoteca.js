// The index and direct YouTube links also work without JavaScript.
(() => {
  const search = document.querySelector('#ricerca');
  const dialog = document.querySelector('.short-view');
  if (search) {
    const normalize = text => text.toLocaleLowerCase('it-IT').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const collections = [...document.querySelectorAll('.library .collection')];
    const months = 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(' ');
    const datePattern = /\b(?:\d{4} \d{1,2} \d{1,2}|\d{1,2} (?:\d{1,2}|[a-z]+) \d{4})\b/g;
    function isoDate(value) {
      let [day, month, year] = value.split(' ');
      if (day.length === 4) [day, year] = [year, day];
      const index = months.findIndex(name => name === month || name.slice(0, 3) === month || (month === 'sett' && name === 'settembre'));
      if (index >= 0) month = String(index + 1);
      return [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
    }
    const records = collections.flatMap(section => [...section.querySelectorAll('.reel')].map(row => {
      const dates = new Set([...row.querySelectorAll('time[datetime]')].map(time => time.dateTime.slice(0, 10)));
      if (row.dataset.day) dates.add(row.dataset.day);
      const heading = section.querySelector('h2').textContent;
      const keywords = [...row.querySelectorAll('h3, .rubric, time, p')].map(i => i.textContent);
      return {row, dates, text:normalize([heading, row.dataset.topic, ...dates, ...keywords].join(' '))};
    }));
    const feedback = document.querySelector('.matches');
    const filter = () => {
      const query = normalize(search.value);
      // Match each complete date as a unit, including in queries such as "Ryanair 11 dic 2026".
      const requestedDates = (query.match(datePattern) || []).map(isoDate);
      const terms = query.replace(datePattern, ' ').split(' ').filter(Boolean);
      let count = 0;
      for (const {row,dates,text} of records) {
        row.hidden = !requestedDates.every(date => dates.has(date)) ||
          !terms.every(word => word === 'ia' ? /\bia\b/.test(text) : text.includes(word));
        if (!row.hidden) count++;
      }
      for (const section of collections) section.hidden = !section.querySelector('.reel:not([hidden])');
      feedback.hidden = !query;
      feedback.querySelector('[role=status]').textContent = count === 0 ?
        'Nessun risultato. Prova un altro titolo o una data come 13 dic 2026 o 13/12/2026.' :
        count === 1 ? 'Un risultato' : count + ' risultati';
    };
    function reset() { search.value = ''; filter(); }
    search.closest('.find-video').hidden = false;
    search.addEventListener('input', filter);
    feedback.querySelector('button').addEventListener('click', () => { reset(); search.focus(); });
    document.querySelector('.catalog-head nav').addEventListener('click', event => {
      if (event.target.closest('a') && !event.ctrlKey && !event.metaKey) reset();
    });
    window.addEventListener('pageshow', filter);
    window.addEventListener('hashchange', () => {
      if (document.getElementById(location.hash.slice(1))?.closest('[hidden]')) reset();
    });
    filter();
  }
  const yt = window.PoliticoYouTube;
  if (!yt || !dialog || typeof dialog.showModal !== 'function') return;
  const shorts = [...document.querySelectorAll('.open-short[data-youtube]')]
    .filter(link => yt.valid(link.dataset.youtube));
  const screen = dialog.querySelector('.short-screen');
  const next = dialog.querySelector('.advance');
  const previous = dialog.querySelector('.previous');
  const name = dialog.querySelector('#short-name');
  const youtube = dialog.querySelector('.short-yt');
  const close = dialog.querySelector('.short-head button');
  const visible = () => shorts.filter(link => !link.closest('[hidden]'));
  let clip, current;
  function stop() {
    clip?.destroy();
    clip = null;
  }
  function open(link) {
    document.getElementById('film')?.dispatchEvent(new Event('pd:pause'));
    stop();
    current = link;
    name.textContent = link.querySelector('h3')?.textContent || link.getAttribute('aria-label') || 'Short';
    youtube.href = link.href;
    youtube.hidden = false;
    const single = visible().length < 2;
    next.hidden = single;
    if (previous) previous.hidden = single;
    if (!dialog.open) dialog.showModal();
    clip = yt.mount(screen, link.dataset.youtube, name.textContent);
  }
  for (const link of shorts) {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', event => {
      if (!yt.plainClick(event)) return;
      event.preventDefault();
      open(link);
    });
  }
  function step(direction) {
    const list = visible();
    if (list.length < 2) return;
    open(list[(list.indexOf(current) + direction + list.length) % list.length]);
  }
  previous?.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (!event.repeat) step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => { if (!dialog.open) stop(); });
  window.addEventListener('pagehide', () => { if (dialog.open) dialog.close(); stop(); });
})();
