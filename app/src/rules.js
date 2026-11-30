// Validation rules + normalisation. Pure functions, no DOM, no storage.
(function (root) {
  'use strict';

  const CAMPUS_DOMAIN = '@uni.example.edu';

  const MESSAGES = {
    OK: 'Reserved!',
    E_NAME: 'Name must be 2–40 characters without digits or the symbols < > ".',
    E_EMAIL: 'Use your campus email ending in @uni.example.edu.',
    E_BOOK: 'Unknown book ID. Pick a book from the catalogue.',
    E_DAYS: 'Pickup period must be a whole number of days from 1 to 7.',
    E_DUP: 'You have already reserved this book.',
    E_LIMIT: 'You already hold 2 reservations – the maximum per student.',
    E_NONE: 'No copies of this book are available right now.'
  };

  const clean = v => String(v ?? '').trim();
  const normalizeName = v => clean(v).replace(/\s+/g, ' ');
  const normalizeEmail = v => clean(v).toLowerCase();
  const normalizeBookId = v => clean(v).toUpperCase();

  function isValidName(name) {
    return name.length >= 2 && name.length <= 40 && !/[0-9<>"]/.test(name);
  }

  function isValidEmail(email) {
    return email.length > CAMPUS_DOMAIN.length && email.length <= 60 &&
      !email.includes(' ') && email.split('@').length === 2 && email.endsWith(CAMPUS_DOMAIN);
  }

  // v2 (fix F3): digits only, like the Excel rule. Number() alone accepted "3.0", "1e0", "0x3", "+3".
  function parseDays(raw) {
    const text = clean(raw);
    if (!/^[0-9]+$/.test(text)) return null;
    const n = parseInt(text, 10);
    return n >= 1 && n <= 7 ? n : null;
  }

  const api = { CAMPUS_DOMAIN, MESSAGES, normalizeName, normalizeEmail, normalizeBookId, isValidName, isValidEmail, parseDays };
  root.Rules = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
