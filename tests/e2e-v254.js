/* e2e-v254.js — v2.5.4: charts centred (equal left/right margin) on every phone width; Before/After has Z, X, Y charts with clearly different colours.
 * Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = '/home/claude/shots254'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };

// margins of every drawn line chart on the page: left = gap from the canvas edge to the plot, right = gap after the plot
const margins = page => page.evaluate(() => Array.from(document.querySelectorAll('canvas')).filter(c => c.__lay && c.offsetParent && !c.__lay.valueAt).map(c => {
  const L = c.__lay; return { id: c.id || c.className, left: Math.round(L.L), right: Math.round(L.W - L.L - L.pw), W: Math.round(L.W), pw: Math.round(L.pw) };
}));

(async () => {
  const b = await chromium.launch(); const errs = [];
  const sizes = [[320, 640, 'dark', 'w320_dark'], [360, 780, 'dark', 'w360_dark'], [390, 844, 'light', 'w390_light'], [412, 915, 'dark', 'w412_dark'], [1366, 900, 'light', 'desktop_light'], [1366, 900, 'dark', 'desktop_dark']];
  for (const [w, h, theme, tag] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2.5 : 1, colorScheme: theme, serviceWorkers: 'block' }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(tag + ': ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(tag + ': ' + m.text()); });
    await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:""};' }));
    await page.goto('http://127.0.0.1:8123/index.html?source=demo'); await page.waitForTimeout(800);
    if (await page.locator('#lgOffline').isVisible().catch(() => false)) await page.click('#lgOffline');

    // 1) live chart on the Measure screen
    await page.waitForTimeout(400);
    const live = (await margins(page)).filter(m => m.id === 'liveChart')[0];
    check(tag + ': live chart centred', live && Math.abs(live.left - live.right) <= 1 && live.pw > live.W * 0.6, JSON.stringify(live));
    await page.locator('#liveChart').screenshot({ path: OUT + '/' + tag + '_live.png' });

    // 2) records: 2 UP + 2 DOWN before with 18 Hz in Z and 32 Hz in X, after without them
    await page.evaluate(async () => {
      const C = window.LiftCore; let k = 0;
      for (const [amp, h0] of [[0.12, 10], [0.01, 12]]) for (const up of [true, false, true, false]) {
        const raw = C.simulateRun({ height: 30, vmax: 1.0, amax: 0.5, jmax: 0.5, up, baro: false, rate: 200, seed: ++k });
        for (let i = 0; i < raw.t.length; i++) { raw.az[i] += amp * Math.sin(2 * Math.PI * 18 * raw.t[i]); raw.ax[i] += amp * 0.6 * Math.sin(2 * Math.PI * 32 * raw.t[i]); }
        const meta = { building: 'Tower BA', lift: 'L-7', from: up ? '1' : '10', to: up ? '10' : '1', date: '2026-12-10 ' + h0 + ':0' + k % 10, kind: 'ride', persons: 1, orient: 'door', operator: 'QC', org: 'Walton' };
        await Store.add(meta, { t: Array.from(raw.t), ax: Array.from(raw.ax), ay: Array.from(raw.ay), az: Array.from(raw.az) }, { dir: up ? 'up' : 'down' });
      }
    });
    await page.click('[data-tab=history]'); await page.evaluate(() => AppApi.renderHistory()); await page.waitForTimeout(600);

    // 3) Results charts of one record
    await page.locator('#histList li .hist-line').first().click(); await page.waitForTimeout(2500);
    const res = await margins(page);
    const bad = res.filter(m => Math.abs(m.left - m.right) > 1);
    check(tag + ': every Results chart centred (' + res.length + ' charts)', res.length >= 3 && !bad.length, bad.length ? JSON.stringify(bad.slice(0, 3)) : '');
    const fc = page.locator('canvas.chart:visible').first(); if (await fc.count()) await fc.screenshot({ path: OUT + '/' + tag + '_result_first.png' });
    if (tag === 'w360_dark' || tag === 'desktop_light') await page.screenshot({ path: OUT + '/' + tag + '_results_full.png', fullPage: true });

    // 4) Before / After
    await page.click('[data-tab=history]'); await page.waitForTimeout(400);
    const cbs = page.locator('#histList li .cmp-cb'); const n = await cbs.count();
    for (let i = 0; i < n; i++) await cbs.nth(i).check();
    await page.click('#btnBA'); await page.waitForFunction(() => document.querySelectorAll('#baRuns li').length === 8, null, { timeout: 90000 });
    await page.fill('#baWork', 'Guide shoes replaced'); await page.click('#baGo'); await page.waitForTimeout(800);
    const axes = await page.$$eval('canvas.ba-chart', cs => cs.map(c => c.dataset.axis).join(''));
    check(tag + ': Before/After shows Z, X, Y for UP and DOWN', axes === 'zxyzxy', axes);
    const ba = (await margins(page)).filter(m => /ba-chart/.test(m.id));
    check(tag + ': Before/After charts centred', ba.length === 6 && ba.every(m => Math.abs(m.left - m.right) <= 1), JSON.stringify(ba[0]));
    // both colours really on the canvas, and clearly apart
    const col = await page.evaluate(() => {
      const st = Charts.baStyles(Charts.themeColors()), hex = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16));
      const B = hex(st.before.color), A = hex(st.after.color), cv = document.querySelector('canvas.ba-chart'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let nb = 0, na = 0; const near = (i, c) => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 60;
      for (let i = 0; i < d.length; i += 4) { if (near(i, B)) nb++; else if (near(i, A)) na++; }
      return { nb, na, dist: Math.abs(B[0] - A[0]) + Math.abs(B[1] - A[1]) + Math.abs(B[2] - A[2]), before: st.before.color, after: st.after.color };
    });
    check(tag + ': Before and After colours both drawn and far apart', col.nb > (w < 500 ? 200 : 80) && col.na > (w < 500 ? 200 : 80) && col.dist > 250, JSON.stringify(col));
    for (const ax of [0, 1, 2]) { const c = page.locator('canvas.ba-chart').nth(ax); await c.scrollIntoViewIfNeeded(); await c.screenshot({ path: OUT + '/' + tag + '_ba_up_' + 'zxy'[ax] + '.png' }); }
    await ctx.close();
  }
  check('no page or console errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
