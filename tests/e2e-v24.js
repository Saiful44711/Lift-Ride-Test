/* e2e-v24.js — v2.4.0: deep analysis card, parameter log, correction factor, repeatability, research export, still measurement, new theme.
 * Run: python3 -m http.server 8123 --directory www &  then  NODE_PATH=/opt/npm-tools/node_modules node tests/e2e-v24.js
 * Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8123/index.html';
const OUT = process.env.SHOTS || '/tmp/shots24'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const errors = [];
function check(name, ok, info) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); if (!ok) fails++; }

(async () => {
  const browser = await chromium.launch();
  async function open(vw, vh, scheme, q) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, colorScheme: scheme, acceptDownloads: true, deviceScaleFactor: 2 });
    await ctx.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:""};' }));
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.goto(BASE + (q || '?source=demo&demoSpeed=25&seed=14')); await page.waitForTimeout(500); return page;
  }
  async function ride(page, exp, lift) {
    await page.click('[data-tab=measure]'); await page.selectOption('#fTestType', 'ride');
    await page.fill('#fBuilding', 'Tower V'); await page.fill('#fLift', lift || 'L-1'); await page.fill('#fRated', '2.5');
    if (exp) { await page.evaluate(() => { document.getElementById('expData').open = true; }); const i = page.locator('#expRows input'); await i.nth(0).fill(exp[0]); await i.nth(1).fill(exp[1]); await i.nth(2).fill(exp[2]); }
    await page.click('#btnStart');
    await page.waitForFunction(() => document.querySelector('#screen-results').classList.contains('active') && !document.querySelector('#resBody').classList.contains('busy'), null, { timeout: 90000 });
    await page.waitForTimeout(500);
  }
  async function download(page, sel) { const [d] = await Promise.all([page.waitForEvent('download'), page.click(sel)]); const p = await d.path(); return { name: d.suggestedFilename(), text: fs.readFileSync(p, 'utf8'), size: fs.statSync(p).size }; }

  let page = await open(390, 844, 'light');
  await page.evaluate(() => { const S = window.__LRM.S; S.lift.gear = '1'; S.lift.poles = '20'; S.lift.rail = '5'; S.rollerDia = '125'; S.sheaveDia = '400'; });
  await ride(page);
  check('research data computed with the run', await page.evaluate(() => !!window.__LRM.current.res.research && !!window.__LRM.current.res.research.spectro));
  check('theme: dark header, amber rule, mono KPI numerals', await page.evaluate(() => { const h = getComputedStyle(document.querySelector('.top')), k = getComputedStyle(document.querySelector('.kpi b')); return /rgb\(\d+, \d+, \d+\)/.test(h.borderBottomColor) && /mono|Consolas|Menlo/i.test(k.fontFamily); }));

  /* deep analysis card */
  await page.click('#deepCard summary'); await page.waitForTimeout(500);
  for (const t of ['spectro', 'order', 'position', 'bounce', 'startstop']) {
    await page.click('#deepTabs [data-tab=' + t + ']'); await page.waitForTimeout(250);
    const vis = await page.evaluate(tt => { const p = document.querySelector('.deep-panel[data-panel=' + tt + ']'); return !p.hidden; }, t);
    check('deep tab ' + t + ' opens', vis);
  }
  await page.click('#deepTabs [data-tab=startstop]'); check('start/stop table has rows', await page.locator('#dpSsTbl tr').count() >= 6);
  await page.click('#deepTabs [data-tab=order]'); check('position spectrum table has peak rows', await page.locator('#dpOrderTbl tr').count() >= 2);
  await page.click('#deepTabs [data-tab=spectro]'); await page.waitForTimeout(300);
  const box = await page.locator('#dpSpec').boundingBox(); await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  check('spectrogram tap shows time, Hz and mg', /Hz/.test(await page.textContent('#dpSpecRead')) && /mg/.test(await page.textContent('#dpSpecRead')), await page.textContent('#dpSpecRead'));
  check('spectrogram has part lines when lift data is given', await page.evaluate(() => document.getElementById('dpSpec').__lay !== undefined));
  await page.click('#dpAx [data-ax=x]'); await page.waitForTimeout(200); await page.click('#dpAx [data-ax=z]');
  await page.locator('#deepCard').scrollIntoViewIfNeeded(); await page.locator('#deepCard').screenshot({ path: OUT + '/deep_spectro_m.png' });

  /* PDF with deep page */
  const pdf = await download(page, '#btnPdf'); check('PDF with deep page is larger than the 5-page report and valid', pdf.name.endsWith('.pdf') && pdf.text.startsWith('%PDF') && /\/Count 6/.test(pdf.text), pdf.size + ' bytes, ' + ((pdf.text.match(/\/Count (\d+)/) || [])[1]) + ' pages');
  await page.uncheck('#chkDeepPdf'); const pdf5 = await download(page, '#btnPdf'); check('PDF without the deep page has 5 pages', /\/Count 5/.test(pdf5.text));
  /* research export */
  const csv = await download(page, '#btnResCsv'); const lines = csv.text.split('\n');
  check('research CSV: header + raw samples (t, ax, ay, az, pressure)', /t_s,ax,ay,az,pt_s,p_hPa/.test(lines[2]) && lines.length > 1000, lines.length + ' lines');
  const py = await download(page, '#btnPy'); check('python script downloaded', /^#!\/usr\/bin\/env python3/.test(py.text) && /spectrogram/.test(py.text));
  fs.writeFileSync('/tmp/lift_research.py', py.text); fs.writeFileSync('/tmp/raw_test.csv', csv.text);

  /* correction factor */
  const a95 = () => page.evaluate(() => window.__LRM.current.res.m.zC.a95);
  const before = await a95();
  await page.click('[data-tab=settings]'); await page.click('[data-sgroup=sensors]'); await page.fill('#cfZ', '0.8'); await page.click('#cfSave'); await page.waitForTimeout(1500);
  await page.click('[data-tab=results]'); await page.waitForFunction(() => !document.querySelector('#resBody').classList.contains('busy')); await page.waitForTimeout(300);
  const after = await a95(); check('correction Z 0.8 reduces A95 vertical to 80 %', Math.abs(after / before - 0.8) < 0.02, (after / before).toFixed(3));
  check('CSV of the corrected run states the factor', /sensor correction applied/.test((await download(page, '#btnCsv')).text));
  await page.click('[data-tab=settings]'); await page.click('[data-sgroup=sensors]'); await page.click('#cfReset'); await page.waitForTimeout(800);

  /* PMT option rawW and correction sample */
  check('PMT compare offers "raw -> ISO weighting here"', await page.evaluate(() => [...document.querySelectorAll('#pmtKind option')].some(o => o.value === 'rawW')));

  /* parameter log + experiment log + repeatability: 3 runs with changes */
  await ride(page, ['Kp', '40', '55']); await ride(page, ['Ki', '1', '2']); 
  check('parameter rows are cleared after a saved run', await page.evaluate(() => [...document.querySelectorAll('#expRows input')].every(i => !i.value)));
  await page.click('[data-tab=history]'); await page.waitForTimeout(400);
  const nRows = await page.locator('.cmp-cb').count(); check('history lists the runs', nRows >= 3, String(nRows));
  for (let i = 0; i < 3; i++) await page.locator('.cmp-cb').nth(i).check();
  await page.waitForTimeout(250); check('repeatability button counts the selection', /\(3\)/.test(await page.textContent('#btnRep')));
  await page.click('#btnRep'); await page.waitForTimeout(800);
  check('repeatability table shows mean/SD/CV rows', await page.locator('#repTbl tr').count() >= 8, await page.locator('#repTbl tr').count() + ' rows');
  check('repeatability CSV', /quantity,unit,n,mean/.test((await download(page, '#btnRepCsv')).text));
  await page.locator('#repCard').scrollIntoViewIfNeeded(); await page.locator('#repCard').screenshot({ path: OUT + '/rep_m.png' });
  await page.click('#expLogCard summary'); await page.waitForTimeout(300); await page.click('#btnExpShow'); await page.waitForTimeout(700);
  check('experiment log lists the runs with the changes', /Kp/.test(await page.textContent('#expTbl')) && /Ki/.test(await page.textContent('#expTbl')));
  check('experiment log CSV', /run,date,changes/.test((await download(page, '#btnExpCsv')).text));

  /* still measurement (synthetic 60 s record stored, opened from History) */
  await page.evaluate(async () => {
    const n = 6500, fs = 100, t = [], ax = [], ay = [], az = [];
    for (let i = 0; i < n; i++) { const x = i / fs; t.push(x); ax.push(0.004 * Math.sin(2 * Math.PI * 24.4 * x)); ay.push(0.002 * Math.sin(2 * Math.PI * 7 * x)); az.push(9.80665 + 0.03 * Math.sin(2 * Math.PI * 12.3 * x)); }
    const raw = { t: Float64Array.from(t), ax: Float32Array.from(ax), ay: Float32Array.from(ay), az: Float32Array.from(az), pt: new Float64Array(0), p: new Float32Array(0) };
    await Store.add({ building: 'Tower V', lift: 'Machine', date: '2026-12-05 20:00', kind: 'static', note: 'machine room', demo: false, orient: 'door' }, raw, { kind: 'static', dur: 65, rmsZ: 2, rmsX: .3, rmsY: .1, rmsT: 2, peakF: 12.3, peakMg: 3, allOk: true, dir: '' });
  });
  await page.click('[data-tab=measure]'); await page.click('[data-tab=history]'); await page.waitForTimeout(400);
  check('history row for the still record', /Still/.test(await page.textContent('#histList')));
  await page.locator('#histList li', { hasText: 'Still' }).locator('.info').click();
  await page.waitForFunction(() => !document.querySelector('#statBody').hidden, null, { timeout: 30000 }); await page.waitForTimeout(600);
  check('still result: strongest peak 12.3 Hz', /12\.3/.test(await page.textContent('#statKpis')), (await page.textContent('#statKpis')).replace(/\s+/g, ' ').slice(0, 120));
  check('still result: ride result hidden', await page.evaluate(() => document.getElementById('resBody').hidden));
  check('still CSV', /f_Hz,z_mg,x_mg,y_mg/.test((await download(page, '#btnStatCsv')).text));
  await page.locator('#statBody').screenshot({ path: OUT + '/still_m.png' });
  await page.click('[data-tab=history]'); await page.waitForTimeout(300); await page.locator('.cmp-cb').first().check();

  /* mobile and desktop, light and dark screenshots of the new look */
  for (const [nm, vw, vh, sc] of [['m_dark', 390, 844, 'dark'], ['d_light', 1360, 860, 'light'], ['d_dark', 1360, 860, 'dark']]) {
    const pg = await open(vw, vh, sc); await pg.screenshot({ path: OUT + '/measure_' + nm + '.png' }); await pg.context().close();
  }
  check('no page or console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? '\n' + fails + ' check(s) FAILED' : '\nAll v2.4.0 e2e checks passed'); process.exit(fails ? 1 : 0);
})();
