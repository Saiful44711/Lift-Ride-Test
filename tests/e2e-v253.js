/* e2e-v253.js — v2.5.3 Admin: Before / After on team records; users moved to Settings → Users. Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = '/home/claude/shots253'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [w, h, theme, tag] of [[360, 800, 'dark', 'mobile_dark'], [1366, 900, 'light', 'desktop_light']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, serviceWorkers: 'block', acceptDownloads: true }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"demo",updateRepo:""};' }));
    await page.goto('http://127.0.0.1:8123/index.html?source=demo'); await page.waitForTimeout(700);
    await page.fill('#lgUser', 'admin'); await page.fill('#lgPass', 'admin123'); await page.click('#lgGo'); await page.waitForTimeout(800);
    check(tag + ': admin signed in, Admin tab shown', await page.locator('#screen-admin').isVisible());
    check(tag + ': users list is no longer on the Admin screen', !(await page.locator('#screen-admin #usTbl').count()) && !(await page.locator('#screen-admin #rqList').count()));
    // a technician uploads 4 runs before the work (strong 18 Hz) and 4 after
    await page.evaluate(async () => {
      const C = window.LiftCore; let k = 0;
      for (const [amp, bld, h0] of [[0.12, 'Varendra L7 before', 16], [0.01, 'Varendra L7 After', 18]]) for (const up of [true, false, true, false]) {
        const raw = C.simulateRun({ height: 27, vmax: 1.0, amax: 0.5, jmax: 0.5, up, baro: false, rate: 100, seed: ++k });
        for (let i = 0; i < raw.t.length; i++) raw.az[i] += amp * Math.sin(2 * Math.PI * 18 * raw.t[i]);
        await Backend.upload({ clientId: 'ba-run-' + k, meta: { building: bld, lift: '25926', from: up ? '1' : '8', to: up ? '8' : '1', date: '2026-12-12 ' + h0 + ':1' + k, kind: 'ride', persons: 1, orient: 'door' },
          summary: { dir: up ? 'up' : 'down', height: 27, vPeak: 1, aMax: 0.5, jMax: 0.5, a95z: up ? 10 : 9, allOk: false }, raw: { t: Array.from(raw.t), ax: Array.from(raw.ax), ay: Array.from(raw.ay), az: Array.from(raw.az) } });
      }
    });
    await page.click('#adRefresh'); await page.fill('#adQ', 'Varendra L7'); await page.locator('#adQ').press('Enter'); await page.waitForTimeout(900);
    const rows = page.locator('#adTbl tr', { hasText: 'Varendra L7' }); const n = await rows.count();
    check(tag + ': 8 team records listed', n === 8, String(n));
    for (let i = 0; i < n; i++) await rows.nth(i).locator('.ad-cb').check();
    check(tag + ': Before / After button counts 8', /\(8\)/.test(await page.locator('#adBA').innerText()) && await page.locator('#adBA').isEnabled());
    await page.click('#adBA'); await page.waitForFunction(() => document.querySelectorAll('#baRuns li').length === 8, null, { timeout: 120000 });
    check(tag + ': panel opens on the Admin screen', await page.locator('#screen-admin #baPanel').isVisible());
    const sides = await page.$$eval('#baRuns .ba-side', x => x.map(e => e.textContent));
    check(tag + ': split 4 before / 4 after', sides.filter(s => s === 'BEFORE').length === 4, sides.join(','));
    await page.fill('#baWork', 'Guide shoes and rail joints adjusted'); await page.click('#baGo'); await page.waitForTimeout(600);
    const txt = await page.locator('#baOut').innerText();
    check(tag + ': same lift ID, different building names -> no "more than one lift" warning', !/more than one lift/.test(txt));
    check(tag + ': improvement shown for UP and DOWN', (await page.locator('.ba-group').count()) === 2 && (await page.locator('.ba-table td.ba-v-better').count()) >= 2);
    check(tag + ': 18 Hz peak gone', /1[78]\.\d Hz Z[\s\S]*gone/.test(txt));
    if (tag === 'mobile_dark') {
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#baPdf')]);
      const p = OUT + '/ba_admin.pdf'; await dl.saveAs(p); check('PDF from Admin', fs.readFileSync(p).slice(0, 4).toString() === '%PDF', fs.statSync(p).size + ' bytes');
    }
    await page.locator('#baPanel').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/admin_ba_${tag}.png` });
    await page.locator('.ba-group').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/admin_ba_result_${tag}.png` });
    await page.locator('#adTbl').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/admin_list_${tag}.png` });
    // Settings → Users
    await page.click('[data-tab=settings]'); await page.click('[data-sgroup=users]'); await page.waitForTimeout(500);
    check(tag + ': Settings → Users shows requests and users', await page.locator('#rqCard').isVisible() && await page.locator('#usCard').isVisible() && (await page.locator('#usTbl tr').count()) >= 2);
    await page.screenshot({ path: `${OUT}/settings_users_${tag}.png` });
    await ctx.close();
  }
  // a normal user never sees the Users group
  { const ctx = await b.newContext({ serviceWorkers: 'block' }); const page = await ctx.newPage();
    await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"demo",updateRepo:""};' }));
    await page.goto('http://127.0.0.1:8123/index.html?source=demo'); await page.waitForTimeout(600);
    await page.fill('#lgUser', 'demo'); await page.fill('#lgPass', 'demo123'); await page.click('#lgGo'); await page.waitForTimeout(700);
    await page.click('[data-tab=settings]'); check('normal user: no Users group, no Admin tab', await page.locator('#sgUsers').isHidden() && await page.locator('#tabAdmin').isHidden());
    await ctx.close(); }
  check('no page or console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'All v2.5.3 checks passed'); process.exit(fails ? 1 : 0);
})();
