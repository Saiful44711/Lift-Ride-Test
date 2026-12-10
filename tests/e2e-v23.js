/* e2e-v23.js — v2.3.0: worker + cache, door test, phone-motion warning, saved lifts, PMT comparison, Before/After and Building reports, DB migration.
 * Run: python3 -m http.server 8123 --directory www &  then  NODE_PATH=/opt/npm-tools/node_modules node tests/e2e-v23.js
 * Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8123/index.html';
const OUT = process.env.SHOTS || '/tmp/shots23'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const errors = [];
function check(name, ok, info) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); if (!ok) fails++; }

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  async function newCtx(vw, vh, scheme) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, colorScheme: scheme, acceptDownloads: true, deviceScaleFactor: 2, permissions: ['microphone'] });
    await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:"Saiful44711/Lift-Ride-Test"};' }));
    return ctx;
  }
  async function open(ctx, q) {
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.goto(BASE + (q || '')); await page.waitForTimeout(400); return page;
  }
  async function record(page, lift, extra) {
    await page.click('[data-tab=measure]');
    await page.fill('#fBuilding', 'Tower V'); await page.fill('#fLift', lift || 'L-2'); await page.fill('#fRated', '2.5');
    if (extra) await extra();
    await page.click('#btnStart');
    await page.waitForFunction(() => document.querySelector('#screen-results').classList.contains('active') && !document.querySelector('#resBody').classList.contains('busy'), null, { timeout: 60000 });
    await page.waitForTimeout(500);
  }
  async function shot(page, sel, file) { const h = page.locator(sel).first(); await h.scrollIntoViewIfNeeded(); await page.waitForTimeout(150); await h.screenshot({ path: OUT + '/' + file }); }

  /* ---------- 1. worker, cache, no freezing ---------- */
  let ctx = await newCtx(390, 844, 'light');
  let page = await open(ctx, '?source=demo&demoSpeed=25&seed=14');
  await record(page);
  check('analysis ran in a Web Worker', await page.evaluate(() => Analyzer.stats.worker === true));
  await page.click('[data-tab=history]'); await page.waitForTimeout(300);
  await page.click('#histList li .info'); await page.waitForTimeout(800);
  const h1 = await page.evaluate(() => Analyzer.stats.hits);
  await page.click('[data-tab=history]'); await page.waitForTimeout(200); await page.click('#histList li .info'); await page.waitForTimeout(500);
  const h2 = await page.evaluate(() => Analyzer.stats.hits);
  check('reopening the same record uses the stored result (no new calculation)', h2 > h1, 'hits ' + h1 + ' → ' + h2);
  const fr = await page.evaluate(async () => {
    const raw = LiftCore.simulateRun({ height: 140, vmax: 4, rate: 200, seed: 3 });
    const t0 = performance.now(); LiftCore.analyze(raw, {}); const sync = performance.now() - t0;
    let last = performance.now(), maxGap = 0, run = true; (function tick() { const n = performance.now(); maxGap = Math.max(maxGap, n - last); last = n; if (run) requestAnimationFrame(tick); })();
    await new Promise(r => setTimeout(r, 100)); maxGap = 0;
    const w0 = performance.now(); await Analyzer.analyze(raw, {}, { cid: 'perf1' }); const wall = performance.now() - w0; run = false;
    const c0 = performance.now(); await Analyzer.analyze(raw, {}, { cid: 'perf1' }); const cached = performance.now() - c0;
    return { n: raw.t.length, sync: Math.round(sync), wall: Math.round(wall), maxGap: Math.round(maxGap), cached: +cached.toFixed(1) };
  });
  console.log('   long recording', JSON.stringify(fr));
  check('screen stays responsive while a long record is analysed', fr.maxGap < 120, 'frame gap ' + fr.maxGap + ' ms (the same analysis blocks the main thread for ' + fr.sync + ' ms)');
  check('cached result is instant', fr.cached < 10, fr.cached + ' ms');

  /* ---------- 2. chart keeps single-sample peaks ---------- */
  const spike = await page.evaluate(() => {
    const n = 300000, x = new Float64Array(n), y = new Float64Array(n); for (let i = 0; i < n; i++) { x[i] = i / 1000; y[i] = Math.sin(i / 2000) * 0.1; } y[150001] = 5;
    const cv = document.createElement('canvas'), lay = Charts.draw(cv, { width: 600, height: 300, dpr: 1, series: [{ x, y }], ymin: -1, ymax: 6, colors: { bg: '#ffffff', fg: '#000', axis: '#888', grid: '#eee', palette: ['#0b63c4'], limit: '#f00' } });
    const ctx = cv.getContext('2d'), yy = Math.round(lay.T + lay.ph - (5 - lay.ymin) / (lay.ymax - lay.ymin) * lay.ph);
    const d = ctx.getImageData(Math.round(lay.L), yy - 3, Math.round(lay.pw), 7).data; let hit = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 150 && d[i] < 90) hit++;
    return hit;
  });
  check('a single 5 g-sample spike in 300 000 points is still drawn', spike > 0, spike + ' blue pixels at the spike height');

  /* ---------- 3. door test ---------- */
  await page.click('[data-tab=measure]');
  await page.selectOption('#fTestType', 'door'); await page.selectOption('#fDoorAction', 'close');
  check('door option shows the door action', await page.locator('#doorOpts').isVisible());
  await page.fill('#fLift', 'L-2'); await page.click('#btnStart');
  await page.waitForFunction(() => window.__LRM.current && window.__LRM.current.door, null, { timeout: 60000 }); await page.waitForTimeout(600);
  const dr = await page.evaluate(() => { const d = window.__LRM.current.door; return { n: d.count, bursts: d.bursts.length, kp: document.querySelectorAll('#doorKpis .kpi').length, vis: !document.querySelector('#doorBody').hidden, res: document.querySelector('#resBody').hidden, cv: document.querySelector('#doorChartV').width }; });
  check('door result shown (KPIs, table, chart), ride result hidden', dr.vis && dr.res && dr.kp === 5 && dr.cv > 0, JSON.stringify(dr));
  await shot(page, '#doorBody', '01_door_mobile_light.png');
  await page.click('[data-tab=history]'); await page.waitForTimeout(300);
  const hist = await page.locator('#histList').innerText();
  check('history lists the door test', /Door/.test(hist), hist.split('\n').filter(l => /Door/.test(l))[0]);
  await page.locator('#histList li .info', { hasText: 'Door' }).first().click(); await page.waitForTimeout(700);
  check('a saved door test reopens', await page.locator('#doorBody').isVisible());
  await page.selectOption('#fTestType', 'ride').catch(() => {});
  await page.click('[data-tab=measure]'); await page.selectOption('#fTestType', 'ride');

  /* ---------- 4. before / after and building reports ---------- */
  await record(page, 'L-2');
  await page.click('[data-tab=history]'); await page.waitForTimeout(400);
  const rows = await page.locator('#histList li').count();
  check('three records saved (2 rides + door)', rows === 3, String(rows));
  const cbs = page.locator('#histList li').filter({ hasNotText: 'Door' }).locator('.cmp-cb');
  await cbs.nth(0).check(); await cbs.nth(1).check();
  check('Before / After button enabled for 2', await page.locator('#btnBA').isEnabled());
  await page.click('#btnBA'); await page.waitForFunction(() => document.querySelectorAll('#baRuns li').length === 2, null, { timeout: 60000 });
  await page.fill('#baWork', 'Speed loop gain changed'); await page.click('#baGo'); await page.waitForTimeout(400);
  if (await page.locator('#baPdf').isEnabled()) {
    let [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#baPdf')]);
    let pth = OUT + '/ba.pdf'; await dl.saveAs(pth); let sz = fs.statSync(pth).size;
    check('Before / After PDF downloaded', fs.readFileSync(pth).slice(0, 4).toString() === '%PDF' && sz > 30000, sz + ' bytes · ' + dl.suggestedFilename());
  } else check('Before / After: UP and DOWN runs are not mixed', /Nothing to compare|only/.test(await page.locator('#baPanel').innerText()));
  await page.click('#baClose');
  let dl, pth, sz;
  await page.waitForTimeout(300);
  check('building list has the building', (await page.locator('#bldSel option').allInnerTexts()).includes('Tower V'));
  [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#btnBld')]);
  pth = OUT + '/building.pdf'; await dl.saveAs(pth); sz = fs.statSync(pth).size;
  check('Building PDF downloaded', fs.readFileSync(pth).slice(0, 4).toString() === '%PDF' && sz > 20000, sz + ' bytes · ' + dl.suggestedFilename());
  await shot(page, '#screen-history .card', '02_history_mobile_light.png');
  require('child_process').execSync('pdftoppm -r 45 -png ' + OUT + '/ba.pdf ' + OUT + '/ba && pdftoppm -r 45 -png ' + OUT + '/building.pdf ' + OUT + '/building');

  /* ---------- 5. PMT comparison ---------- */
  await page.click('#histList li .info'); await page.waitForTimeout(800);
  const csv = await page.evaluate(() => { const r = window.__LRM.current.res, MG = 1000 / 9.80665, sh = 2.3; let s = 'PMT EVA export\nDevice;EVA-625\nTime [s];X [mg];Y [mg];Z [mg]\n';
    for (let i = Math.round(sh * r.fs); i < r.t.length; i++) s += [r.t[i], r.series.wx[i] * MG * 1.05, r.series.wy[i] * MG * 1.05, r.series.wz[i] * MG * 1.05].map(v => v.toFixed(4).replace('.', ',')).join(';') + '\n'; return s; });
  await page.click('#pmtCard summary');
  await page.setInputFiles('#pmtFile', { name: 'pmt.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }); await page.waitForTimeout(400);
  check('PMT columns recognised', (await page.locator('#pmtMsg').innerText()).includes('columns') && await page.locator('#pmtMap').isVisible() && (await page.inputValue('#pmtZ')) === '3', await page.locator('#pmtMsg').innerText());
  await page.click('#pmtAuto'); await page.waitForTimeout(500);
  const off = parseFloat(await page.inputValue('#pmtOff'));
  check('auto-align finds the 2.3 s shift', Math.abs(off - 2.3) < 0.25, String(off));
  await page.click('#pmtGo'); await page.waitForTimeout(700);
  const pm = await page.evaluate(() => ({ rows: document.querySelectorAll('#pmtTbl tr').length, cards: document.querySelectorAll('#pmtCharts .chart-card').length, z: document.querySelectorAll('#pmtTbl tr')[7] && document.querySelectorAll('#pmtTbl tr')[7].innerText }));
  check('PMT table (9 lines) and 3 overlay charts', pm.rows === 10 && pm.cards === 3, JSON.stringify(pm));
  check('Z difference is about -5 % (PMT file was made 5 % higher)', /−?-4|-5/.test(pm.z.replace('−', '-')), pm.z.replace(/\s+/g, ' '));
  await shot(page, '#pmtCard', '03_pmt_mobile_light.png');

  /* ---------- 6. saved lifts + phone-motion warnings (fake sensor on top of the demo generator) ---------- */
  await page.evaluate(() => {
    const orig = Sensors.start.bind(Sensors);
    Sensors.detect = () => Promise.resolve({ mode: 'web', accel: true, baro: false });
    Sensors.start = (info, o, onB, onD) => orig(Object.assign({}, info, { mode: 'demo' }), o, onB, onD);
    window.__origStart = Sensors.start;
  });
  await page.evaluate(() => window.__LRM.refreshSensors()); await page.waitForTimeout(300);
  await page.click('[data-tab=measure]'); await page.uncheck('#fSound');
  await page.fill('#fBuilding', 'Plaza K'); await page.fill('#fLift', 'P-9'); await page.fill('#fHeight', '31.5'); await page.fill('#fRated', '1.75');
  await page.click('#liftData summary'); await page.fill('#dGear', '1'); await page.fill('#dPoles', '24'); await page.fill('#aSheave', '420'); await page.locator('#aSheave').blur();
  await page.click('#btnStart');
  await page.waitForFunction(() => document.querySelector('#screen-results').classList.contains('active'), null, { timeout: 60000 }); await page.waitForTimeout(800);
  const pr = await page.evaluate(() => JSON.parse(localStorage.getItem('liftmeter.lifts') || '{}'));
  check('a real (non-DEMO) run stores the lift data', pr['plaza k|p-9'] && pr['plaza k|p-9'].height == 31.5 && pr['plaza k|p-9'].sheave === '420', JSON.stringify(pr['plaza k|p-9'] && { h: pr['plaza k|p-9'].height, r: pr['plaza k|p-9'].rated, s: pr['plaza k|p-9'].sheave }));
  await page.click('[data-tab=measure]'); await page.fill('#fBuilding', 'Other'); await page.fill('#fLift', 'X-1'); await page.fill('#fHeight', ''); await page.fill('#fRated', '');
  await page.fill('#fBuilding', 'plaza k'); await page.locator('#fBuilding').dispatchEvent('change'); await page.fill('#fLift', 'P-9'); await page.locator('#fLift').dispatchEvent('change'); await page.waitForTimeout(300);
  check('typing the same Building + Lift ID fills the saved data', (await page.inputValue('#fHeight')) === '31.5' && (await page.inputValue('#fRated')) === '1.75' && await page.locator('#profNote').isVisible());
  check('datalist offers the saved building', await page.evaluate(() => Array.from(document.querySelectorAll('#dlBuild option')).some(o => o.value === 'Plaza K')));
  await page.click('[data-tab=settings]'); await page.click('[data-sgroup=lift]'); await page.waitForTimeout(200);
  check('Settings → Saved lifts lists it', (await page.locator('#liftList').innerText()).includes('Plaza K'));
  await shot(page, '#liftsCard', '04_savedlifts.png');

  // fake sensors for the motion warnings
  await page.evaluate(() => {
    window.__fake = { mode: 'still' };
    Sensors.start = (info, o, onB) => { let t = 0; const iv = setInterval(() => {
      const b = { t: [], ax: [], ay: [], az: [], pt: [], p: [] };
      for (let k = 0; k < 10; k++) { t += 0.01; let ax = 0.02, ay = -0.01, az = 9.81; const m = window.__fake.mode;
        if (m === 'shaky' && t < 9) { ax += Math.sin(t * 40) * 0.5; ay += Math.cos(t * 33) * 0.5; }
        if (m === 'tilt' && t > 4.5) { const th = 25 * Math.PI / 180; ay = az * Math.sin(th); az = az * Math.cos(th); }
        b.t.push(t); b.ax.push(ax); b.ay.push(ay); b.az.push(az); }
      onB(b); }, 100); return Promise.resolve({ stop() { clearInterval(iv); return Promise.resolve(); } }); };
  });
  await page.evaluate(() => { window.__fake.mode = 'shaky'; });
  await page.click('[data-tab=measure]'); await page.click('#btnStart'); await page.waitForTimeout(3800);
  check('moving phone during calibration: asked to hold still and calibrate again', /moving/i.test(await page.locator('#recMsg').innerText()), await page.locator('#recMsg').innerText());
  await page.click('#btnStop').catch(() => {}); await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__fake.mode = 'tilt'; });
  await page.click('[data-tab=measure]'); await page.waitForTimeout(300);
  if (await page.locator('#btnStart').isDisabled()) await page.waitForTimeout(1500);
  await page.click('#btnStart'); await page.waitForTimeout(7800);
  check('tilting the phone during the run shows a warning', await page.locator('#recWarn').isVisible() && /moved or tilted/.test(await page.locator('#recWarn').innerText()), await page.locator('#recWarn').innerText());
  await shot(page, '#recCard', '05_motionwarn_mobile.png');
  await page.click('#btnStop').catch(() => {}); await page.waitForTimeout(1200);

  /* ---------- 7. drive parameters ---------- */
  await page.click('[data-tab=settings]'); await page.click('[data-sgroup=lift]');
  await page.fill('#paramText', 'Code,Name,Note\nF2-00,Speed loop proportional gain 1,low speed\nF2-01,Speed loop integral time 1\nF3-05,S-curve acceleration start time');
  await page.click('#paramSave'); await page.waitForTimeout(200);
  check('parameter list saved', /3 parameters saved/.test(await page.locator('#paramMsg').innerText()), await page.locator('#paramMsg').innerText());
  await shot(page, '#paramCard', '06_params.png');
  await page.click('#paramClear'); await page.waitForTimeout(200);
  check('parameter list removed', /No parameter list/.test(await page.locator('#paramMsg').innerText()));
  await ctx.close();

  /* ---------- 8. desktop dark: results with PMT + history ---------- */
  ctx = await newCtx(1366, 900, 'dark'); page = await open(ctx, '?source=demo&demoSpeed=25&seed=14'); await record(page);
  await page.click('#pmtCard summary'); await page.waitForTimeout(300);
  await shot(page, '#chartTools', '07_desktop_dark_charttools.png');
  await page.click('[data-tab=settings]'); await page.waitForTimeout(300); await page.screenshot({ path: OUT + '/08_desktop_dark_more.png', fullPage: false });
  await page.click('[data-tab=measure]'); await page.selectOption('#fTestType', 'door'); await page.waitForTimeout(200); await shot(page, '#recCard', '09_desktop_dark_doorsetup.png');
  await ctx.close();

  /* ---------- 9. database migration v1 -> v2 ---------- */
  ctx = await newCtx(390, 844, 'light'); page = await ctx.newPage(); page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(BASE.replace('index.html', 'js/core.js')); await page.addScriptTag({ url: '/js/core.js' });
  await page.evaluate(() => new Promise(res => {
    const raw = LiftCore.simulateRun({ seed: 9 }), rq = indexedDB.open('liftmeter', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('runs', { keyPath: 'id', autoIncrement: true });
    rq.onsuccess = () => { const d = rq.result, tx = d.transaction('runs', 'readwrite');
      tx.objectStore('runs').add({ created: Date.now() - 1000, meta: { building: 'Old B', lift: 'L-1', date: '2026-11-20 10:00', floors: '', from: '', to: '', note: '', orient: 'door', demo: false, source: 'web', persons: '1' }, summary: { dir: 'up', height: 36, vPeak: 2.5, aMax: 1, jMax: 1.2, allOk: true },
        raw: { t: Float64Array.from(raw.t), ax: Float32Array.from(raw.ax), ay: Float32Array.from(raw.ay), az: Float32Array.from(raw.az), pt: new Float64Array(0), p: new Float64Array(0) } });
      tx.oncomplete = () => { d.close(); res(); }; };
  }));
  await page.goto(BASE); await page.waitForTimeout(500); await page.click('[data-tab=history]'); await page.waitForTimeout(500);
  check('old (v2.2) record is still listed after the upgrade', (await page.locator('#histList').innerText()).includes('Old B'));
  await page.click('#histList li .info'); await page.waitForTimeout(1200);
  check('old record opens and is analysed', await page.evaluate(() => !!(window.__LRM.current && window.__LRM.current.res && window.__LRM.current.res.m.height > 20)));
  const dbv = await page.evaluate(() => new Promise(res => { const q = indexedDB.open('liftmeter'); q.onsuccess = () => { const d = q.result, o = { v: d.version, stores: Array.from(d.objectStoreNames) }; d.close(); res(o); }; }));
  check('database upgraded: raw data in its own store', dbv.v === 2 && dbv.stores.includes('raws'), JSON.stringify(dbv));
  await ctx.close(); await browser.close();

  console.log('\nconsole/page errors: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
  check('no JS errors', errors.length === 0);
  console.log(fails ? '\n' + fails + ' FAILED' : '\nAll v2.3 e2e tests passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
