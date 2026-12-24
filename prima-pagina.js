(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const dial = byId('arrivo');
  const less = byId('prima');
  const more = byId('dopo');
  const min = 16 * 60;
  const max = 19 * 60;
  const step = 5;
  const stamp = m => [Math.floor(m / 60), m % 60].map(n => String(n).padStart(2, '0')).join(':');
  let arrival = 17 * 60 + 45;
  let adjusted = false;

  function compare(id, closing) {
    const delta = arrival - closing;
    const result = byId(id);
    result.dataset.esito = delta > 0 ? 'dopo' : delta < 0 ? 'prima' : 'pari';
    result.textContent = delta === 0 ? 'In orario' :
      Math.abs(delta) + (Math.abs(delta) === 1 ? ' minuto ' : ' minuti ') + result.dataset.esito;
  }

  function display(value) {
    arrival = Math.min(max, Math.max(min, value));
    dial.textContent = stamp(arrival);
    dial.setAttribute('aria-valuenow', arrival);
    dial.setAttribute('aria-valuetext', stamp(arrival));
    less.setAttribute('aria-disabled', arrival === min);
    more.setAttribute('aria-disabled', arrival === max);
    compare('pezzoli', 17 * 60 + 30);
    compare('cavazzoni', 18 * 60);
  }

  function change(value) {
    adjusted = true;
    display(value);
  }

  less.addEventListener('click', () => change(arrival - step));
  more.addEventListener('click', () => change(arrival + step));
  dial.addEventListener('keydown', event => {
    const keys = {
      ArrowDown: arrival - step, ArrowLeft: arrival - step,
      ArrowUp: arrival + step, ArrowRight: arrival + step,
      PageDown: arrival - 30, PageUp: arrival + 30, Home: min, End: max
    };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    change(keys[event.key]);
  });

  // The shared calculator is created on demand by nazionale.js.
  // Seed it only after a deliberate clock change, keeping the reader’s travel time.
  byId('turno').addEventListener('click', () => {
    requestAnimationFrame(() => {
      const end = byId('endtime');
      const trip = byId('trip');
      if (!end || !trip) return;
      if (adjusted && trip.validity.valid) {
        end.value = stamp(arrival - trip.valueAsNumber);
        end.dispatchEvent(new Event('input'));
        adjusted = false;
      }
      const reflect = () => {
        if (!trip.validity.valid || !end.validity.valid) return;
        const [hours, minutes] = end.value.split(':').map(Number);
        const m = hours * 60 + minutes + trip.valueAsNumber;
        if (m >= min && m <= max) display(m);
      };
      trip.addEventListener('input', reflect);
      end.addEventListener('input', reflect);
      byId('reset').addEventListener('click', reflect);
    });
  });

  display(arrival);
  dial.setAttribute('role', 'spinbutton');
  dial.tabIndex = 0;
  less.hidden = more.hidden = false;
})();
