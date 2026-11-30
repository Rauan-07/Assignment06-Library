// Reproduces review findings against a version directory (default baseline/v1). Usage: node repro_node.js [dir]
const path = require('path');
const dir = path.resolve(process.argv[2] || path.join(__dirname, '../../baseline/v1'));
const R = require(path.join(dir, 'src/rules.js'));
const S = require(path.join(dir, 'src/store.js'));
const { reserve } = require(path.join(dir, 'src/reservation.js'));
const log = (k, v) => console.log(k.padEnd(52), v);
const mem = raw => ({ getItem: () => raw, setItem() {}, removeItem() {} });
const unwrap = x => (x && x.state ? x.state : x);

// F1 stored XSS vector: HTML in the local part of a campus email passes the email rule
const payload = '<img/src="x"/onerror=window.__xss=1>@uni.example.edu';
log('F1 isValidEmail(<img ...>@uni.example.edu)', R.isValidEmail(R.normalizeEmail(payload)));

// F2 corrupted / wrong-shaped localStorage
for (const [label, raw] of [['F2 load("{broken json")', '{broken json'], ['F2 load(\'{"books":7}\')', '{"books":7}']]) {
  try {
    const st = unwrap(S.load(mem(raw)));
    log(label, 'returns books=' + JSON.stringify(st.books) + ' reservations=' + JSON.stringify(st.reservations));
    try { reserve(st, { name: 'Ab Cd', email: 'ab@uni.example.edu', bookId: 'BK-201', days: '3' }); log('   ...then reserve()', 'ok'); }
    catch (e) { log('   ...then reserve()', 'THROWS ' + e.constructor.name + ': ' + e.message); }
  } catch (e) { log(label, 'THROWS ' + e.constructor.name + ': ' + e.message); }
}

// F3 pickup-days parity (Excel rule accepts digits only)
for (const d of ['3', '3.0', '1e0', '0x3', '+3', '07', '']) {
  const st = { books: [{ id: 'BK-201', title: 't', copies: 9 }], reservations: [] };
  log(`F3 days ${JSON.stringify(d)}`, reserve(st, { name: 'Ab Cd', email: 'ab@uni.example.edu', bookId: 'BK-201', days: d }).result.code);
}

// F4 save failure (storage full / disabled)
const full = { getItem: () => null, removeItem() {}, setItem() { const e = new Error('quota exceeded'); e.name = 'QuotaExceededError'; throw e; } };
try { log('F4 save() with full storage', 'returns ' + S.save(full, S.seed())); }
catch (e) { log('F4 save() with full storage', 'THROWS ' + e.name + ' (uncaught inside the submit handler)'); }
