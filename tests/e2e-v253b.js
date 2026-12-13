/* e2e-v253b.js — v2.5.3 red parts beyond the ISO limit; zoom on one chart only. Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = '/home/claude/shots253'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [w, h, theme, tag] of [[1366, 900, 'light', 'desktop_light'], [390, 844, 'dark', 'mobile_dark']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, serviceWorkers: 'block' }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:""};' }));
    await page.goto('http://127.0.0.1:8123/index.html?source=demo&demoSpeed=25&seed=14'); await page.waitForTimeout(700);
    if (await page.locator('#lgOffline').isVisible().catch(() => false)) await page.click('#lgOffline');
    await page.click('[data-tab=limits]'); await page.click('#lsMan'); await page.fill('#lMaxv', '12'); await page.locator('#lMaxv').blur(); await page.waitForTimeout(200);
    await page.click('[data-tab=measure]'); await page.click('#btnStart');
    await page.waitForFunction(() => document.querySelector('#screen-results').classList.contains('active') && !document.querySelector('#resBody').classList.contains('busy'), null, { timeout: 90000 });
    await page.waitForTimeout(700);
    await page.click('#cmIso'); await page.waitForTimeout(500);
    const st = await page.evaluate(() => { const it = Report.chartConfigs(window.__LRM.current.res, { maxv: 12, maxh: 20, accel: 1, decel: 1, jerk: 2 }, { mode: 'iso', limits: true }).filter(x => x.id === 'vibz')[0]; return it.cfg.stats + ' | over ' + JSON.stringify(it.cfg.over); });
    // red pixels on the vibz canvas
    const red = await page.$eval('[data-chart=vibz] canvas', c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 1] < 130 && d[i + 2] < 130 && d[i] - d[i + 1] > 90) n++; return n; });
    check(tag + ': red drawing where the signal is beyond ±6 mg', red > 300, red + ' red pixels');
    check(tag + ': chart note tells it', /RED: beyond ±6 mg/.test(st), (st.match(/RED[^\n·]*/) || [''])[0]);
    await page.locator('[data-chart=vibz]').scrollIntoViewIfNeeded(); await page.locator('[data-chart=vibz]').screenshot({ path: `${OUT}/red_${tag}.png` });
    // zoom one chart, the other stays
    await page.click('[data-chart=vibz] button[title="Zoom in"]'); await page.waitForTimeout(150);
    const v = await page.evaluate(() => [window.__LRM.chartState.view.vibz, window.__LRM.chartState.view.speed, window.__LRM.chartState.view.vibx]);
    check(tag + ': zoom changes only that chart', !!v[0] && !v[1] && !v[2], JSON.stringify(v));
    await ctx.close();
  }
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'All v2.5.3 chart checks passed'); process.exit(fails ? 1 : 0);
})();
