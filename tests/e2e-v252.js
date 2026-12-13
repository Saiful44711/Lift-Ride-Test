/* e2e-v252.js — v2.5.2 update check survives the GitHub API 403 (shared-network rate limit). Design & Developed by Md. Saiful Islam */
const { chromium } = require('playwright');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  async function scenario(apiStatus, rawVersion, rawStatus) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const page = await c.newPage();
    page.on('pageerror', e => errs.push(e.message));
    await c.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_CONFIG={cloudUrl:"",updateRepo:"Saiful44711/Lift-Ride-Test"};' }));
    await c.route('**/build-info.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.LRM_BUILD={version:"2.5.1",build:19,sha:"x",kind:"apk"};window.Capacitor={isNativePlatform:function(){return true;}};' }));
    let apiCalls = 0, rawCalls = 0;
    await c.route('https://api.github.com/**', r => { apiCalls++; return apiStatus === 200
      ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ tag_name: 'v2.5.2-b20', name: 'v2.5.2 (build 20)', assets: [{ name: 'LiftRideTest.apk', browser_download_url: 'https://example.invalid/a.apk' }] }) })
      : r.fulfill({ status: apiStatus, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"message":"API rate limit exceeded"}' }); });
    await c.route('https://raw.githubusercontent.com/**', r => { rawCalls++; return r.fulfill({ status: rawStatus || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ version: rawVersion }) }); });
    await page.goto('http://127.0.0.1:8123/index.html?source=demo'); await page.waitForTimeout(700);
    if (await page.locator('#lgOffline').isVisible().catch(() => false)) await page.click('#lgOffline');
    await page.click('[data-tab=settings]'); await page.click('[data-sgroup=help]');
    const before = apiCalls; await page.click('#btnUpdCheck'); await page.waitForFunction(() => !/Checking/.test(document.getElementById('updMsg').textContent), null, { timeout: 15000 });
    const msg = await page.locator('#updMsg').innerText(), pg = await page.locator('#updPage').isVisible(), href = await page.locator('#updPage').getAttribute('href');
    const info = await page.evaluate(() => Updater.check().catch(e => ({ error: e.message })));
    await c.close(); return { msg, pg, href, info, apiCalls: apiCalls - before, rawCalls };
  }
  let r = await scenario(403, '2.5.2');
  check('API 403 + newer version on GitHub -> update found through the fallback', /Update available: v2\.5\.2/.test(r.msg), r.msg);
  check('fallback download link is the latest release APK', r.info.url === 'https://github.com/Saiful44711/Lift-Ride-Test/releases/latest/download/LiftRideTest.apk', r.info.url);
  r = await scenario(403, '2.5.1');
  check('API 403 + same version -> "latest version", no error', /latest version/.test(r.msg) && !/Could not/.test(r.msg), r.msg);
  r = await scenario(403, '2.5.2', 500);
  check('both fail -> clear message', /Could not check: GitHub answered 403/.test(r.msg), r.msg);
  check('"Open releases page" button always there in the phone app', r.pg && /releases\/latest$/.test(r.href), r.href);
  r = await scenario(200, '2.5.2');
  check('version file works -> GitHub API not used at all', /Update available: v2\.5\.2/.test(r.msg) && r.apiCalls === 0, r.msg + ' · api calls ' + r.apiCalls);
  r = await scenario(200, '2.5.2', 500);
  check('version file down, API works -> uses the release (build number)', /v2\.5\.2 \(build 20\)/.test(r.msg) && r.info.build === 20, r.msg);
  // version compare
  const p = await (await b.newContext()).newPage(); await p.goto('http://127.0.0.1:8123/index.html?source=demo'); await p.waitForTimeout(400);
  const v = await p.evaluate(() => [Updater._vcmp('2.10.0', '2.9.9'), Updater._vcmp('2.5.1', '2.5.1'), Updater._vcmp('2.5.1', '2.5.2')]);
  check('version compare 2.10.0 > 2.9.9, equal, older', v.join() === '1,0,-1', v.join());
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'All v2.5.2 checks passed'); process.exit(fails ? 1 : 0);
})();
