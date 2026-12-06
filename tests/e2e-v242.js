/* e2e-v242.js — v2.4.2: Limits and Settings tabs replace More; Settings sub-menu. Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = '/home/claude/shots242'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [w, h, theme, tag] of [[390, 844, 'light', 'mobile_light'], [390, 844, 'dark', 'mobile_dark'], [1366, 860, 'light', 'desktop_light'], [1366, 860, 'dark', 'desktop_dark']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, serviceWorkers: 'block' }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:""};' }));
    await page.goto('http://127.0.0.1:8123/index.html?source=demo&demoSpeed=25&seed=14'); await page.waitForTimeout(900);
    if (await page.locator('#lgOffline').isVisible().catch(() => false)) await page.click('#lgOffline');
    const tabs = await page.$$eval('.tabs button:not([hidden])', bs => bs.map(x => x.innerText.trim().toLowerCase()));
    if (tag === 'mobile_light') check('bottom menu: measure, results, history, limits, settings', JSON.stringify(tabs) === JSON.stringify(['measure', 'results', 'history', 'limits', 'settings']), tabs.join(','));
    await page.click('[data-tab=limits]'); await page.waitForTimeout(250);
    if (tag === 'mobile_light') check('Limits tab shows the limits card', await page.locator('#limitsCard').isVisible());
    await page.screenshot({ path: `${OUT}/limits_${tag}.png` });
    await page.click('[data-tab=settings]'); await page.click('[data-sgroup=general]'); await page.waitForTimeout(200);
    if (tag === 'mobile_light') {
      check('General shows theme + instrument + analysis', await page.locator('#sTheme').isVisible() && await page.locator('#btnCheck').isVisible() && await page.locator('#aLp').isVisible());
      check('General hides cloud and limits', !(await page.locator('#cloudCard').isVisible()) && !(await page.locator('#limitsCard').isVisible()));
      for (const [g, id] of [['sensors', '#corrCard'], ['lift', '#liftsCard'], ['account', '#cloudCard'], ['help', '#guide']]) { await page.click(`[data-sgroup=${g}]`); await page.waitForTimeout(120); check('group ' + g + ' shows ' + id, await page.locator(id).isVisible() && !(await page.locator('#sTheme').isVisible())); await page.screenshot({ path: `${OUT}/settings_${g}_${tag}.png` }); }
      await page.reload(); await page.waitForTimeout(800); if (await page.locator('#lgOffline').isVisible().catch(() => false)) await page.click('#lgOffline');
      await page.click('[data-tab=settings]'); await page.waitForTimeout(200);
      check('last settings group is remembered', await page.locator('#guide').isVisible());
      await page.click('[data-sgroup=general]');
    }
    await page.screenshot({ path: `${OUT}/settings_general_${tag}.png` });
    // results -> "change limits" button opens the Limits tab
    await page.click('[data-tab=measure]'); await page.selectOption('#fTestType', 'ride'); await page.click('#btnStart'); await page.waitForFunction(() => document.querySelector('#screen-results').classList.contains('active') && !document.querySelector('#resBody').classList.contains('busy'), null, { timeout: 90000 });
    await page.waitForTimeout(500);
    if (tag === 'mobile_light') { await page.click('[data-tab=results]'); await page.waitForTimeout(300); const g = page.locator('#btnLimitsGo'); if (await g.isVisible()) { await g.click(); await page.waitForTimeout(200); check('Results "limits" link opens the Limits tab', await page.locator('#screen-limits').evaluate(e => e.classList.contains('active'))); } else check('Results limits link visible', false); }
    await ctx.close();
  }
  check('no page or console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'All v2.4.2 checks passed'); process.exit(fails ? 1 : 0);
})();
