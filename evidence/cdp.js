// Drives a real index.html in headless Chrome (DevTools Protocol): DAST check + screenshots. Local files only.
// node cdp.js dast <app|baseline/v1>     node cdp.js shots
const { spawn } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path');
const [mode, ver = 'app'] = process.argv.slice(2);
const ROOT = path.resolve(__dirname, '..'), OUT = __dirname;
const port = 9600 + Math.floor(Math.random() * 300);
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.error('timeout'); ch.kill('SIGKILL'); process.exit(2); }, 60000);
const PAYLOAD = '<img/src="x"/onerror=window.__xss=1>@uni.example.edu';

(async () => {
  let tabs; for (let i = 0; i < 50 && !tabs; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); } }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); let id = 0; const pend = {}; const errors = [];
  const send = (m, p = {}) => new Promise(res => { const i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (d.id && pend[d.id]) pend[d.id](d.result); };
  await new Promise(r => ws.onopen = r);
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1120, height: 760, deviceScaleFactor: 1, mobile: false });
  const open = async v => { await send('Page.navigate', { url: 'file://' + path.join(ROOT, v, 'index.html') }); await sleep(900);
    await send('Runtime.evaluate', { expression: 'localStorage.clear()' }); await send('Page.reload'); await sleep(900); };
  const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result.value;
  const submit = (n, e, b, d) => ev(`(()=>{const g=i=>document.getElementById(i);g('name').value=${JSON.stringify(n)};g('email').value=${JSON.stringify(e)};g('bookId').value=${JSON.stringify(b)};g('days').value=${JSON.stringify(d)};g('reserve-form').requestSubmit();})()`);
  const shot = async name => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(s.data, 'base64')); console.log('saved', name); };

  if (mode === 'select') {
    await open(ver);
    await submit('Dana Serikova', 'dana@uni.example.edu', 'BK-203', '9'); await sleep(300);
    console.log(`version=${ver}\nchosen book=BK-203, submitted (rejected: days=9)\nresult=` + await ev("document.getElementById('result').textContent") +
      '\nbook selected after re-render=' + await ev("document.getElementById('bookId').value"));
  } else if (mode === 'dast') {
    await open(ver);
    await submit('Test Student', PAYLOAD, 'BK-203', '3'); await sleep(500);
    console.log(`version=${ver}\npayload=${PAYLOAD}\nresult=` + await ev("document.getElementById('result').textContent") +
      '\nimg elements injected into reservation list=' + await ev("document.querySelectorAll('#reservations img').length") +
      '\nonerror payload executed (window.__xss)=' + (await ev('window.__xss') || 0) +
      '\nlist text=' + await ev("document.getElementById('reservations').textContent") + '\njs errors=' + JSON.stringify(errors));
    await shot(ver === 'app' ? 'code-07-xss-neutralised-v2' : 'code-06-xss-executes-v1');
  } else {
    await open('app');
    await submit('Aruzhan Tulegenova', 'aruzhan@uni.example.edu', 'BK-201', '3');
    await submit('  Timur   Akhmetov ', ' Timur@UNI.Example.EDU ', 'BK-202', '7'); await sleep(200); await shot('code-01-reserved');
    await submit('Aruzhan Tulegenova', 'ARUZHAN@uni.example.edu', 'BK-201', '1'); await sleep(200); await shot('code-02-duplicate');
    await submit('Aruzhan Tulegenova', 'aruzhan@uni.example.edu', 'BK-203', '5');
    await submit('Aruzhan Tulegenova', 'aruzhan@uni.example.edu', 'BK-202', '5'); await sleep(200); await shot('code-03-limit');
    await submit('Dana Serikova', 'dana@uni.example.edu', 'BK-201', '2.5'); await sleep(200); await shot('code-04-days-invalid');
    await submit('Ali Nurlanov', 'ali@example.com', 'BK-203', '3'); await sleep(200); await shot('code-05-email-invalid');
    await ev("localStorage.setItem('libReserve.v1','{broken json')"); await send('Page.reload'); await sleep(900); await shot('code-08-corrupted-storage-recovered');
    console.log('js errors=' + JSON.stringify(errors));
  }
  ch.kill('SIGKILL'); process.exit(0);
})().catch(e => { console.error(e); ch.kill('SIGKILL'); process.exit(1); });
