/* e2e-v25.js — v2.5.0 Before / After on screen, several runs per side. Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = '/home/claude/shots25'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [w, h, theme, tag] of [[390, 844, 'dark', 'mobile_dark'], [390, 844, 'light', 'mobile_light'], [1366, 900, 'light', 'desktop_light']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, serviceWorkers: 'block', acceptDownloads: true }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:""};' }));
    await page.goto('http://127.0.0.1:8123/index.html?source=demo'); await page.waitForTimeout(800);
    if (await page.locator('#lgOffline').isVisible().catch(() => false)) await page.click('#lgOffline');
    // 2 UP + 2 DOWN before (strong 18 Hz guide-shoe vibration), the same after without it; work at 11:00
    await page.evaluate(async () => {
      const C = window.LiftCore; let k = 0;
      for (const [amp, h0] of [[0.12, 10], [0.01, 12]]) for (const up of [true, false, true, false]) {
        const raw = C.simulateRun({ height: 30, vmax: 1.0, amax: 0.5, jmax: 0.5, up, baro: false, rate: 200, seed: ++k });
        for (let i = 0; i < raw.t.length; i++) raw.az[i] += amp * Math.sin(2 * Math.PI * 18 * raw.t[i]);
        const meta = { building: 'Tower BA', lift: 'L-7', from: up ? '1' : '10', to: up ? '10' : '1', date: '2026-12-10 ' + h0 + ':0' + k % 10, kind: 'ride', persons: 1, orient: 'door', operator: 'QC', org: 'Walton' };
        await Store.add(meta, { t: Array.from(raw.t), ax: Array.from(raw.ax), ay: Array.from(raw.ay), az: Array.from(raw.az) }, { dir: up ? 'up' : 'down' });
      }
    });
    await page.click('[data-tab=history]'); await page.evaluate(() => AppApi.renderHistory()); await page.waitForTimeout(600);
    const cbs = page.locator('#histList li .cmp-cb'); const n = await cbs.count();
    for (let i = 0; i < n; i++) await cbs.nth(i).check();
    if (tag === 'mobile_dark') check('Before / After button counts the ticked runs', /\(8\)/.test(await page.locator('#btnBA').innerText()), await page.locator('#btnBA').innerText());
    await page.click('#btnBA'); await page.waitForFunction(() => document.querySelectorAll('#baRuns li').length === 8, null, { timeout: 90000 });
    const sides = await page.$$eval('#baRuns .ba-side', x => x.map(e => e.textContent));
    if (tag === 'mobile_dark') check('auto split: 4 BEFORE then 4 AFTER', sides.join() === 'BEFORE,BEFORE,BEFORE,BEFORE,AFTER,AFTER,AFTER,AFTER', sides.join());
    await page.fill('#baWork', 'Guide shoes replaced'); await page.click('#baGo'); await page.waitForTimeout(500);
    const txt = await page.locator('#baOut').innerText();
    if (tag === 'mobile_dark') {
      check('two direction groups shown (UP and DOWN)', (await page.locator('.ba-group').count()) === 2);
      check('vertical A95 reported as better in both', (await page.locator('.ba-table td.ba-v-better').count()) >= 2, (await page.locator('.ba-table td.ba-v-better').count()) + ' better cells');
      check('18 Hz peak listed as gone', /1[78]\.\d Hz Z[\s\S]*gone/.test(txt));
      check('spectrum charts drawn (Z, X, Y for UP and DOWN)', (await page.locator('canvas.ba-chart').count()) === 6 && await page.$eval('canvas.ba-chart', c => c.width > 100));
      check('mean ± SD shown (2 runs per side)', /±/.test(txt));
      // move one run to the other side -> results cleared until shown again
      await page.locator('#baRuns li').first().click(); await page.waitForTimeout(150);
      check('changing the split clears the old result', (await page.locator('#baOut').innerText()).trim() === '' && await page.locator('#baPdf').isDisabled());
      await page.locator('#baRuns li').first().click(); await page.click('#baGo'); await page.waitForTimeout(400);
      let [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#baPdf')]);
      let p = OUT + '/ba.pdf'; await dl.saveAs(p); const sz = fs.statSync(p).size;
      check('PDF downloaded', fs.readFileSync(p).slice(0, 4).toString() === '%PDF' && sz > 30000, sz + ' bytes ' + dl.suggestedFilename());
      [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#baCsv')]);
      p = OUT + '/ba.csv'; await dl.saveAs(p); const c = fs.readFileSync(p, 'utf8');
      check('CSV downloaded with work note and peak rows', /Guide shoes replaced/.test(c) && /,gone/.test(c), c.split('\n').length + ' lines');
    }
    await page.locator('#baPanel').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/ba_top_${tag}.png` });
    await page.locator('.ba-group').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/ba_up_${tag}.png` });
    await page.locator('canvas.ba-chart').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/ba_chart_${tag}.png` });
    await ctx.close();
  }
  check('no page or console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'All v2.5.0 checks passed'); process.exit(fails ? 1 : 0);
})();
