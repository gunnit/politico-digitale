// D.lgs. 177/2020, tabelle A.2 e B.2. I regimi speciali restano fuori dalla simulazione.
(() => {
  const senato = {
    Abruzzo: 1, Basilicata: 1, Calabria: 1, Campania: 2, 'Emilia-Romagna': 2,
    'Friuli-Venezia Giulia': 1, Lazio: 2, Liguria: 1, Lombardia: 3, Marche: 1,
    Molise: 1, Piemonte: 2, Puglia: 1, Sardegna: 1, Sicilia: 2, Toscana: 1,
    Umbria: 1, Veneto: 2
  };
  const camera = {
    Abruzzo: 1, Basilicata: 1, Calabria: 1, 'Campania 1': 2, 'Campania 2': 2,
    'Emilia-Romagna': 3, 'Friuli-Venezia Giulia': 1, 'Lazio 1': 3, 'Lazio 2': 2,
    Liguria: 1, 'Lombardia 1': 2, 'Lombardia 2': 2, 'Lombardia 3': 2, 'Lombardia 4': 1,
    Marche: 1, Molise: 1, 'Piemonte 1': 2, 'Piemonte 2': 2, Puglia: 4, Sardegna: 1,
    'Sicilia 1': 2, 'Sicilia 2': 3, Toscana: 3, Umbria: 1, 'Veneto 1': 1, 'Veneto 2': 3
  };
  const id = key => document.getElementById(key);
  const house = id('assemblea'), area = id('territorio'), scope = id('copertura');
  const isSenate = () => house.value === 'senato';
  const districts = () => isSenate() ? senato : camera;
  const sum = values => values.reduce((a, b) => a + b, 0);
  // Esempio Camera: undici circoscrizioni da un collegio e tre da due.
  function counts() {
    if (area.value === 'esempio') return [...Array(11).fill(1), 2, 2, 2];
    return area.value === 'tutti' ? Object.values(districts()) : [districts()[area.value]];
  }
  const format = thousands => thousands + '.000';
  function calculate() {
    const n = Number(scope.value);
    const space = area.value === 'tutti';
    const example = area.value === 'esempio';
    const name = example ? 'Esempio su 14 circoscrizioni' : space ? 'Tutte le aree incluse' : area.value;
    const prefix = isSenate() ? 'Senato' : 'Camera';
    id('area-stimata').textContent = prefix + ' · ' + name + ' · ' + n + (n === 1 ? ' collegio' : ' collegi');
    id('totale').textContent = format(n * 6) + '–' + format(n * 7);
    id('unita').textContent = n === 1 ? 'firme nel collegio' : 'firme complessive';
    const note = example
      ? 'Esempio con 11 circoscrizioni da un collegio e 3 da due. Il totale cambia secondo i territori scelti.'
      : space
      ? 'La stima copre ' + n + ' collegi su ' + sum(counts()) + (isSenate() ? ' in 18 regioni.' : ' in 26 circoscrizioni.')
      : isSenate() ? 'Al Senato puoi presentare la lista anche solo in questa regione.'
        : 'Il calcolo riguarda una sola circoscrizione. Alla Camera ne servono almeno 14 su 28.';
    id('vincolo').textContent = note + (n > 1 ? ' Servono da 6.000 a 7.000 firme in ciascun collegio.' : '');
  }
  function chooseScope() {
    const places = counts();
    const required = sum(places.map(n => Math.ceil(n * 2 / 3)));
    const full = sum(places);
    scope.replaceChildren(new Option('Minimo richiesto (' + required + ' su ' + full + ')', required));
    if (required !== full) scope.add(new Option('Tutti i collegi (' + full + ')', full));
    scope.hidden = id('nome-copertura').hidden = required === full;
    calculate();
  }
  function chooseArea() {
    const prev = area.value;
    id('nome-territorio').textContent = isSenate() ? 'Regione' : 'Circoscrizione';
    area.replaceChildren(...Object.keys(districts()).map(place => new Option(place, place)));
    area.add(new Option(isSenate() ? 'Tutte le 18 regioni incluse' : 'Tutte le 26 circoscrizioni incluse', 'tutti'));
    if (!isSenate()) area.add(new Option('Esempio su 14 circoscrizioni', 'esempio'), 0);
    if (prev && prev !== 'esempio') {
      const region = prev.replace(/ [1-4]$/, '');
      const match = Object.keys(districts()).find(name => name === region || name.startsWith(region + ' '));
      area.value = !isSenate() && prev !== 'tutti' ? 'esempio' : match || 'tutti';
    }
    chooseScope();
  }
  house.addEventListener('change', chooseArea);
  area.addEventListener('change', chooseScope);
  scope.addEventListener('change', calculate);
  chooseArea();
  id('selettori').hidden = false;
  id('stampa-piano').addEventListener('click', () => window.print());
  id('stampa-piano').hidden = false;
})();
