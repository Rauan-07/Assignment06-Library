// Persistence: browser localStorage, fictional seed catalogue.
(function (root) {
  'use strict';
  const KEY = 'libReserve.v1';
  const SEED = {
    books: [
      { id: 'BK-201', title: 'Data Structures Workbook', copies: 2 },
      { id: 'BK-202', title: 'Networks for Beginners', copies: 1 },
      { id: 'BK-203', title: 'Discrete Maths Practice Set', copies: 3 }
    ],
    reservations: []
  };
  const seed = () => JSON.parse(JSON.stringify(SEED));

  function load(storage) {
    const raw = storage.getItem(KEY);
    return raw ? JSON.parse(raw) : seed();
  }
  function save(storage, state) { storage.setItem(KEY, JSON.stringify(state)); }
  function reset(storage) { storage.removeItem(KEY); return seed(); }

  const api = { KEY, seed, load, save, reset };
  root.Store = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
