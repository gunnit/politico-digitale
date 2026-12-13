// The static index, MP4 links and sources work even without JavaScript.
(() => {
  const search = document.querySelector('#ricerca');
  const dialog = document.querySelector('.short-view');
  if (search) {
    const normalize = text => text.toLocaleLowerCase('it-IT').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const collections = [...document.querySelectorAll('.library .collection')];
    const formatted = new Intl.DateTimeFormat('it-IT', {dateStyle:'long', timeZone:'UTC'});
    const records = collections.flatMap(section => [...section.querySelectorAll('.reel')].map(row => {
      const date = row.dataset.day || row.querySelector('time')?.dateTime || '';
      const heading = section.querySelector('h2').textContent;
      const keywords = [...row.querySelectorAll('h3, .rubric, time, p')].map(i => i.textContent);
      const dates = normalize([date, date && formatted.format(new Date(date)),date.split('-').reverse().join(' ')].join(' '));
      return {row, dates, text:normalize([heading, row.dataset.topic, dates, ...keywords].join(' '))};
    }));
    const feedback = document.querySelector('.matches');
    const filter = () => {
      const query = normalize(search.value);
      const terms = query.split(' ');
      const dateQuery = /^(?:\d{4} \d{1,2} \d{1,2}|\d{1,2} (?:\d{1,2}|[a-z]+) \d{4})$/.test(query);
      let count = 0;
      for (const {row,dates,text} of records) {
        row.hidden = dateQuery ? !(' '+dates+' ').includes(' '+query+' ') :
          !terms.every(word => word === 'ia' ? /\bia\b/.test(text) : text.includes(word));
        if (!row.hidden) count++;
      }
      for (const section of collections) section.hidden = !section.querySelector('.reel:not([hidden])');
      feedback.hidden = !query;
      feedback.querySelector('[role=status]').textContent = count === 0 ? 'Nessun video trovato.' :
        count === 1 ? 'Un video trovato' : count + ' video trovati';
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
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const shorts = [...document.querySelectorAll('.open-short')];
  const screen = dialog.querySelector('.short-screen');
  const error = dialog.querySelector('[role=status]');
  const cc = dialog.querySelector('.short-cc');
  const next = dialog.querySelector('.advance');
  const name = dialog.querySelector('#short-name');
  const youtube = dialog.querySelector('.short-yt');
  let video, captions = false, current;
  function stop() {
    if (!video) return;
    const previous = video;
    video = null;
    previous.pause();
    previous.removeAttribute('src');
    previous.load();
    screen.replaceChildren();
  }
  function applyCaptions() {
    if (!video) return;
    video.textTracks[0].mode = captions ? 'showing' : 'disabled';
    cc.setAttribute('aria-pressed',String(captions));
  }
  function open(link) {
    document.querySelector('#film')?.pause();
    stop();
    current = link;
    name.textContent = link.querySelector('h3').textContent;
    const channel = link.closest('li')?.querySelector('.short-links a[href^="https://www.youtube.com/shorts/"]');
    youtube.hidden = !channel;
    if (channel) youtube.href = channel.href;
    error.querySelector('a').href = link.href;
    error.hidden = true;
    const clip = document.createElement('video');
    video = clip;
    clip.controls = true;
    clip.playsInline = true;
    clip.poster = link.querySelector('img').src;
    clip.setAttribute('aria-labelledby', 'short-name');
    const track = document.createElement('track');
    track.kind = 'captions';
    track.srclang = 'it';
    track.label = 'Italiano';
    track.src = link.dataset.vtt;
    clip.append(track);
    clip.src = link.href;
    clip.addEventListener('error', () => { if (video === clip) error.hidden = false; });
    clip.textTracks.addEventListener('change', () => {
      if (video !== clip) return;
      captions = track.track.mode === 'showing';
      cc.setAttribute('aria-pressed',String(captions));
    });
    screen.append(clip);
    next.hidden = shorts.filter(s => !s.closest('[hidden]')).length < 2;
    if (!dialog.open) dialog.showModal();
    applyCaptions();
    clip.play().catch(err => {
      if (video === clip && !['NotAllowedError','AbortError'].includes(err.name)) error.hidden = false;
    });
  }
  shorts.forEach(link => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button) return;
      event.preventDefault();
      open(link);
    });
  });
  cc.addEventListener('click', () => { captions = !captions; applyCaptions(); });
  next.addEventListener('click', () => {
    const visible = shorts.filter(s => !s.closest('[hidden]'));
    open(visible[(visible.indexOf(current)+1) % visible.length]);
  });
  dialog.querySelector('.short-head button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dialog.close();
  });
  dialog.addEventListener('close', stop);
  window.addEventListener('pagehide', () => { if (dialog.open) dialog.close(); stop(); });
})();
