// Persistence: browser localStorage, fictional seed catalogue.
// v2: load() never throws and checks the data shape (fix F2); save() returns false instead of throwing (fix F4).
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

  function isValidState(s) {
    return !!s && Array.isArray(s.books) && Array.isArray(s.reservations) &&
      s.books.every(b => b && typeof b.id === 'string' && typeof b.title === 'string' && Number.isInteger(b.copies)) &&
      s.reservations.every(r => r && typeof r.name === 'string' && typeof r.email === 'string' &&
        typeof r.bookId === 'string' && Number.isInteger(r.days));
  }

  // -> { state, recovered }; recovered = stored data was unreadable and replaced with the seed catalogue
  function load(storage) {
    let raw;
    try { raw = storage.getItem(KEY); } catch (e) { return { state: seed(), recovered: true }; }
    if (raw === null) return { state: seed(), recovered: false };
    try {
      const parsed = JSON.parse(raw);
      if (isValidState(parsed)) return { state: parsed, recovered: false };
    } catch (e) { /* fall through to recovery */ }
    return { state: seed(), recovered: true };
  }

  function save(storage, state) {
    try { storage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }

  function reset(storage) {
    try { storage.removeItem(KEY); } catch (e) { /* in-memory state is reset anyway */ }
    return seed();
  }

  const api = { KEY, seed, load, save, reset, isValidState };
  root.Store = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
