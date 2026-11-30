// UI layer: reads the form, calls reserve(), renders catalogue and reservations.
(function () {
  'use strict';
  const { reserve, copiesLeft } = window.Reservation;
  const store = window.Store;
  const form = document.getElementById('reserve-form');
  const result = document.getElementById('result');
  let state = store.load(window.localStorage);

  function render() {
    document.getElementById('bookId').innerHTML = state.books
      .map(b => `<option value="${b.id}">${b.id} · ${b.title} (${copiesLeft(state, b.id)} left)</option>`).join('');
    document.getElementById('reservations').innerHTML = state.reservations
      .map(r => `<li>${r.name} &lt;${r.email}&gt; — ${r.bookId}, ${r.days} days</li>`).join('');
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(form);
    const out = reserve(state, { name: f.get('name'), email: f.get('email'), bookId: f.get('bookId'), days: f.get('days') });
    state = out.state;
    store.save(window.localStorage, state);
    result.textContent = `${out.result.status}: ${out.result.message}`;
    result.className = out.result.status === 'RESERVED' ? 'ok' : 'err';
    render();
  });

  document.getElementById('clear').addEventListener('click', () => { state = store.reset(window.localStorage); result.textContent = ''; render(); });
  render();
})();
