/* e2e-v251.js — v2.5.1 compact History cards + sensor-check limits. Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = '/home/claude/shots251'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [w, h, theme, tag] of [[360, 800, 'dark', 'mobile_dark'], [390, 844, 'light', 'mobile_light'], [1366, 860, 'dark', 'desktop_dark']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, serviceWorkers: 'block' }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:""};' }));
    await page.goto('http://127.0.0.1:8123/index.html?source=demo&demoSpeed=25'); await page.waitForTimeout(800);
    if (await page.locator('#lgOffline').isVisible().catch(() => false)) await page.click('#lgOffline');
    await page.evaluate(async () => {
      const C = window.LiftCore;
      for (const up of [false, true]) { const raw = C.simulateRun({ height: 38, vmax: 1, amax: 0.5, jmax: 0.5, up, baro: false, rate: 100, seed: up ? 3 : 4 });
        await Store.add({ building: 'Varendra L3 before', lift: '76224', from: 'B', to: '10', date: '2026-12-11 09:4' + (up ? 3 : 1), kind: 'ride' }, { t: Array.from(raw.t), ax: Array.from(raw.ax), ay: Array.from(raw.ay), az: Array.from(raw.az) },
          { dir: up ? 'up' : 'down', height: up ? 38.3 : 37.5, vPeak: up ? 0.94 : 0.92, aMax: 0.5, jMax: 0.4, allOk: false }); }
    });
    await page.click('[data-tab=history]'); await page.evaluate(() => AppApi.renderHistory()); await page.waitForTimeout(500);
    const li = page.locator('#histList li').first(); const box = await li.boundingBox();
    const title = await li.locator('.info b').innerText(), line = await li.locator('.hist-line').innerText();
    const lineBox = await li.locator('.hist-line').boundingBox();
    if (tag.startsWith('mobile')) {
      check(tag + ': card height under 150 px (was ~470)', box.height < 150, Math.round(box.height) + ' px');
      check(tag + ': title shows the building name', /Varendra L3 before/.test(title), title);
      check(tag + ': numbers on one line', lineBox.height < 26 && /[↑↓] 3[78]\.\d m · 0\.9\d m\/s/.test(line), line + ' (' + Math.round(lineBox.height) + ' px)');
      check(tag + ': buttons are below the text', (await li.locator('.hist-act').boundingBox()).y > lineBox.y);
    } else check('desktop: card in one row', box.height < 90, Math.round(box.height) + ' px');
    await page.locator('#histList').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/history_${tag}.png` });
    // sensor check (demo)
    await page.click('[data-tab=settings]'); await page.click('[data-sgroup=general]'); await page.click('#btnCheck');
    await page.waitForFunction(() => document.querySelectorAll('#checkTbl tr').length >= 6, null, { timeout: 30000 });
    const t = await page.locator('#checkTbl').innerText();
    if (tag === 'mobile_dark') {
      check('sensor check shows the limits', /Limit: ≥ 95 Hz/.test(t) && /Limit: ≤ 30 mm\/s²/.test(t) && /Limit: ≤ 8 mg/.test(t));
      check('sensor check explains each value', /Vibration above 2 × this value is reliable|high noise floor/i.test(t));
      check('how-to-read line present', await page.locator('#checkHow').isVisible());
    }
    await page.locator('#checkTbl').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/check_${tag}.png` });
    await ctx.close();
  }
  check('no page or console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'All v2.5.1 checks passed'); process.exit(fails ? 1 : 0);
})();
