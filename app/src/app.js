// UI layer: reads the form, calls reserve(), renders catalogue and reservations.
// v2: no innerHTML – every value is put on the page with textContent / DOM nodes (fix F1);
//     a reservation is committed only after it was saved (fix F4); unreadable storage is reported (fix F2).
(function () {
  'use strict';
  const { reserve, copiesLeft } = window.Reservation;
  const store = window.Store;
  const $ = id => document.getElementById(id);
  const form = $('reserve-form');
  const result = $('result');

  const loaded = store.load(window.localStorage);
  let state = loaded.state;

  function node(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = String(text);
    return n;
  }

  function renderCatalogue() {
    const select = $('bookId');
    const chosen = select.value;
    select.replaceChildren(...state.books.map(b => new Option(`${b.id} · ${b.title} (${copiesLeft(state, b.id)} left)`, b.id)));
    if (chosen) select.value = chosen;

    $('catalogue').replaceChildren(...state.books.map(b => {
      const left = copiesLeft(state, b.id);
      const row = node('li', 'book');
      const spine = node('div', 'spine');
      const info = node('div', 'info');
      info.append(node('div', 'title', b.title), node('div', 'meta', `${b.id} · ${b.copies} ${b.copies === 1 ? 'copy' : 'copies'}`));
      row.append(spine, info, node('span', left > 0 ? 'pill free' : 'pill out', left > 0 ? `${left} available` : 'On hold'));
      return row;
    }));
  }

  function renderReservations() {
    $('count').textContent = String(state.reservations.length);
    $('reservations').replaceChildren(...state.reservations.map(r => {
      const tr = document.createElement('tr');
      tr.append(node('td', '', r.name), node('td', 'mono', r.email), node('td', 'mono', r.bookId), node('td', '', `${r.days} d`));
      return tr;
    }));
  }

  function show(kind, text) { result.className = kind; result.textContent = text; }
  function render() { renderCatalogue(); renderReservations(); }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(form);
    const out = reserve(state, { name: f.get('name'), email: f.get('email'), bookId: f.get('bookId'), days: f.get('days') });
    if (out.result.status === 'RESERVED') {
      if (!store.save(window.localStorage, out.state)) {
        show('err', 'REJECTED: The reservation could not be saved (browser storage unavailable). Nothing was reserved.');
        return;
      }
      state = out.state;
      $('name').value = ''; $('email').value = '';
    }
    show(out.result.status === 'RESERVED' ? 'ok' : 'err', `${out.result.status}: ${out.result.message}`);
    render();
  });

  $('clear-demo').addEventListener('click', () => { state = store.reset(window.localStorage); show('', ''); render(); });

  render();
  if (loaded.recovered) show('err', 'Saved data was unreadable, so the demo catalogue was restored.');
})();
