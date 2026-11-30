const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { reserve } = require('../src/reservation.js');
const store = require('../src/store.js');
const suite = JSON.parse(fs.readFileSync(path.join(__dirname, 'test-cases.json'), 'utf8'));

test('common suite (sequential, shared state)', async t => {
  let state = { books: suite.seedBooks.map(b => ({ ...b })), reservations: [] };
  for (const c of suite.cases) {
    await t.test(`${c.id} ${c.category}`, () => {
      const out = reserve(state, c);
      state = out.state;
      assert.equal(out.result.status, c.expectedStatus);
      assert.equal(out.result.code, c.expectedCode);
      if ('expectedCopiesLeft' in c) assert.equal(out.result.copiesLeft, c.expectedCopiesLeft);
    });
  }
});

test('store: empty storage gives seed catalogue', () => {
  const mem = { getItem: () => null };
  assert.equal(store.load(mem).books.length, 3);
});
