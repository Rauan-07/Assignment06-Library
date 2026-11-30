// Business logic: reserve(state, input) -> { state, result }. Pure, no DOM, no storage.
(function (root) {
  'use strict';
  const R = (typeof module !== 'undefined' && module.exports) ? require('./rules.js') : root.Rules;
  const MAX_PER_STUDENT = 2;

  const reject = (state, code) => ({ state, result: { status: 'REJECTED', code, message: R.MESSAGES[code] } });

  function copiesLeft(state, bookId) {
    const book = state.books.find(b => b.id === bookId);
    return book ? book.copies - state.reservations.filter(r => r.bookId === bookId).length : 0;
  }

  function reserve(state, input) {
    const name = R.normalizeName(input.name);
    const email = R.normalizeEmail(input.email);
    const bookId = R.normalizeBookId(input.bookId);

    if (!R.isValidName(name)) return reject(state, 'E_NAME');
    if (!R.isValidEmail(email)) return reject(state, 'E_EMAIL');
    const book = state.books.find(b => b.id === bookId);
    if (!book) return reject(state, 'E_BOOK');
    const days = R.parseDays(input.days);
    if (days === null) return reject(state, 'E_DAYS');

    const mine = state.reservations.filter(r => r.email === email);
    if (mine.some(r => r.bookId === bookId)) return reject(state, 'E_DUP');
    if (mine.length >= MAX_PER_STUDENT) return reject(state, 'E_LIMIT');
    if (copiesLeft(state, bookId) <= 0) return reject(state, 'E_NONE');

    const next = { books: state.books, reservations: [...state.reservations, { name, email, bookId, days }] };
    const left = copiesLeft(next, bookId);
    return {
      state: next,
      result: { status: 'RESERVED', code: 'OK', copiesLeft: left, days,
        message: `${R.MESSAGES.OK} Copies left: ${left}. Pick up within ${days} days.` }
    };
  }

  const api = { reserve, copiesLeft, MAX_PER_STUDENT };
  root.Reservation = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
