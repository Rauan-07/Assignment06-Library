// Run: npm test   (Node 18+, no dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { reserve } = require('../src/reservation.js');
const R = require('../src/rules.js');
const store = require('../src/store.js');
const suite = JSON.parse(fs.readFileSync(path.join(__dirname, 'test-cases.json'), 'utf8'));

// ---- Common suite: the same file drives the Excel TestResults sheet -------------------------
test('common suite TC01–TC16 (sequential, shared state)', async t => {
  let state = { books: suite.seedBooks.map(b => ({ ...b })), reservations: [] };
  const observed = [];
  for (const c of suite.cases) {
    await t.test(`${c.id} ${c.category}`, () => {
      const out = reserve(state, c);
      state = out.state;
      observed.push({ id: c.id, status: out.result.status, code: out.result.code, copiesLeft: out.result.copiesLeft ?? '' });
      assert.equal(out.result.status, c.expectedStatus);
      assert.equal(out.result.code, c.expectedCode);
      if ('expectedCopiesLeft' in c) assert.equal(out.result.copiesLeft, c.expectedCopiesLeft);
    });
  }
  fs.writeFileSync(path.join(__dirname, '..', '..', 'evidence', 'code-observed.json'), JSON.stringify(observed, null, 2));
});

// ---- Code-only regression tests for review findings ------------------------------------------
const mem = (raw = null) => ({ getItem: () => raw, setItem() {}, removeItem() {} });

test('store: empty storage gives seed catalogue', () => {
  const { state, recovered } = store.load(mem());
  assert.equal(state.books.length, 3);
  assert.equal(recovered, false);
});

test('F2: broken JSON in storage does not throw, catalogue restored', () => {
  const { state, recovered } = store.load(mem('{broken json'));
  assert.equal(recovered, true);
  assert.equal(state.books.length, 3);
});

test('F2: wrong-shaped data is rejected and reserve() still works', () => {
  const { state, recovered } = store.load(mem('{"books":7}'));
  assert.equal(recovered, true);
  assert.equal(reserve(state, { name: 'Ab Cd', email: 'ab@uni.example.edu', bookId: 'BK-201', days: '3' }).result.code, 'OK');
});

test('F3: pickup days accept digits only (same as the Excel rule)', () => {
  for (const d of ['3.0', '1e0', '0x3', '+3', '-1', ' ', 'three']) assert.equal(R.parseDays(d), null, d);
  assert.equal(R.parseDays(' 7 '), 7);
  assert.equal(R.parseDays('07'), 7);
});

test('F4: save() returns false instead of throwing when storage is full', () => {
  const full = { getItem: () => null, removeItem() {}, setItem() { throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); } };
  assert.equal(store.save(full, store.seed()), false);
});

test('F4: storage that throws on read still gives a usable state', () => {
  const blocked = { getItem() { throw new Error('SecurityError'); }, setItem() {}, removeItem() {} };
  const { state, recovered } = store.load(blocked);
  assert.equal(recovered, true);
  assert.equal(state.books.length, 3);
});
