/* e2e-v253c.js — v2.5.3 import Drive record files / a Drive folder zip on a PC. Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const C = require('../www/js/core.js'), L = require('../www/js/cloudlogic.js');
const OUT = '/home/claude/shots253'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
// build a fake Drive download: Varendra/25926/*.json.gz (2 before + 2 after) and one loose file
const D = '/tmp/lrt_drive'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(path.join(D, 'Varendra', '25926'), { recursive: true });
let k = 0; const files = [];
for (const [amp, tag, hh] of [[0.12, 'before', '16'], [0.01, 'after', '18']]) for (const up of [true, false]) {
  const raw = C.simulateRun({ height: 27, vmax: 1, amax: 0.5, jmax: 0.5, up, baro: false, rate: 100, seed: ++k });
  for (let i = 0; i < raw.t.length; i++) raw.az[i] += amp * Math.sin(2 * Math.PI * 18 * raw.t[i]);
  const doc = { format: 'LiftRideTest-record', version: 1, id: 'cloud-id-' + k, user: 'rahim', meta: { building: 'Varendra', lift: '25926', from: up ? '1' : '8', to: up ? '8' : '1', date: '2026-12-13 ' + hh + ':1' + k, kind: 'ride' }, summary: { dir: up ? 'up' : 'down' }, raw: L.packRaw(raw) };
  const f = path.join(D, 'Varendra', '25926', `2026-12-13_${hh}1${k} ${up ? 'UP' : 'DOWN'} rahim cloud-id-${k}.json.gz`); fs.writeFileSync(f, zlib.gzipSync(Buffer.from(JSON.stringify(doc)))); files.push(f);
}
const zip = '/tmp/lrt_drive.zip'; fs.rmSync(zip, { force: true });
execFileSync('python3', ['-c', `import zipfile,os,sys\nz=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED)\nfor r,ds,fs in os.walk(sys.argv[2]):\n  for f in fs:\n    p=os.path.join(r,f); z.write(p, os.path.relpath(p, sys.argv[2]))\nz.close()`, zip, D]);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' }); const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:""};' }));
  await page.goto('http://127.0.0.1:8123/index.html?source=demo'); await page.waitForTimeout(700);
  if (await page.locator('#lgOffline').isVisible().catch(() => false)) await page.click('#lgOffline');
  await page.click('[data-tab=history]');
  const done = () => page.waitForFunction(() => /^Imported/.test(document.getElementById('impMsg').textContent), null, { timeout: 120000 });
  await page.setInputFiles('#fileImport', [zip]); await done();
  let m = await page.locator('#impMsg').innerText();
  check('Drive folder zip: 4 records imported', /Imported 4 record/.test(m), m);
  check('History shows them with the project, lift and user', (await page.locator('#histList li', { hasText: 'Varendra · 25926' }).count()) === 4 && /by rahim/.test(await page.locator('#histList').innerText()));
  await page.setInputFiles('#fileImport', files.slice(0, 2)); await done(); m = await page.locator('#impMsg').innerText();
  check('the same files again are not added twice', /Imported 0 record\(s\), 2 already in the list/.test(m), m);
  // folder picker
  await page.setInputFiles('#dirImport', D).catch(async () => { await page.setInputFiles('#dirImport', files); }); await done(); m = await page.locator('#impMsg').innerText();
  check('Import folder: nothing new (all known)', /Imported 0 record/.test(m), m);
  // Before / After on the imported records, instantly (no download)
  const cbs = page.locator('#histList li', { hasText: 'Varendra · 25926' }).locator('.cmp-cb'); for (let i = 0; i < 4; i++) await cbs.nth(i).check();
  const t0 = Date.now(); await page.click('#btnBA'); await page.waitForFunction(() => document.querySelectorAll('#baRuns li').length === 4, null, { timeout: 60000 });
  await page.click('#baGo'); await page.waitForTimeout(400);
  check('Before / After on imported records: 18 Hz peak gone, vertical better', /1[78]\.\d Hz Z[\s\S]*gone/.test(await page.locator('#baOut').innerText()) && (await page.locator('.ba-table td.ba-v-better').count()) >= 2, (Date.now() - t0) + ' ms');
  await page.locator('#histList').scrollIntoViewIfNeeded(); await page.screenshot({ path: OUT + '/import_history_desktop.png' });
  // an old raw-only Drive file gives a clear message
  const old = '/tmp/old_raw_only.json.gz'; fs.writeFileSync(old, zlib.gzipSync(Buffer.from(JSON.stringify({ raw: { t: [0, 1], ax: [0, 0], ay: [0, 0], az: [9.8, 9.8] } }))));
  await page.setInputFiles('#fileImport', [old]); await done(); m = await page.locator('#impMsg').innerText();
  check('old raw-only Drive file -> told to run organizeFiles', /organizeFiles/.test(m), m);
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'All v2.5.3 import checks passed'); process.exit(fails ? 1 : 0);
})();
