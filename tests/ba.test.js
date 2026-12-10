/* ba.test.js — v2.5.0 Before / After logic. Design & Developed by Md. Saiful Islam */
const C = require('../www/js/core.js'), BA = require('../www/js/ba.js');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
function run(up, seed, amp18, dateMin) {
  const raw = C.simulateRun({ height: 30, vmax: 1.0, amax: 0.5, jmax: 0.5, up, baro: false, rate: 200, seed });
  for (let i = 0; i < raw.t.length; i++) raw.az[i] += amp18 * Math.sin(2 * Math.PI * 18 * raw.t[i]);   // a "guide-shoe" vibration at 18 Hz
  return { meta: { building: 'B', lift: 'L1', date: '2026-12-10 ' + String(10 + Math.floor(dateMin / 60)).padStart(2, '0') + ':' + String(dateMin % 60).padStart(2, '0'), persons: 1, fan: false, orient: 'door' }, res: C.analyze(raw, {}) };
}
// before: 2 UP + 2 DOWN with strong 18 Hz; work at ~11:00; after: same without it
const items = [run(true, 1, 0.12, 0), run(false, 2, 0.12, 2), run(true, 3, 0.12, 4), run(false, 4, 0.12, 6),
               run(true, 5, 0.01, 70), run(false, 6, 0.01, 72), run(true, 7, 0.01, 74), run(false, 8, 0.01, 76)];
const sides = BA.autoSplit(items);
check('auto split at the largest time gap: first 4 before, last 4 after', sides.join() === 'before,before,before,before,after,after,after,after', sides.join());
items.forEach((it, i) => it.side = sides[i]);
const out = BA.compute(items);
check('one group per direction', out.groups.length === 2 && out.groups[0].dir === 'up' && out.groups[1].dir === 'down');
for (const g of out.groups) {
  const z = g.rows.find(r => r.key === 'a95z');
  check(g.dir + ': vertical A95 is "better"', z && z.verdict === 'better', z && (z.before.mean.toFixed(1) + ' -> ' + z.after.mean.toFixed(1) + ' (' + z.pct.toFixed(0) + ' %)'));
  check(g.dir + ': 2 runs on each side are averaged', z.before.n === 2 && z.after.n === 2 && z.before.sd !== null);
  const v = g.rows.find(r => r.key === 'v95'); check(g.dir + ': speed is neutral ("same" or "changed", never better/worse)', v.verdict === 'same' || v.verdict === 'changed', v.verdict);
  const p = g.peaks.find(p => p.axis === 'Z' && Math.abs(p.f - 18) < 1);
  check(g.dir + ': the 18 Hz peak is reported as gone', p && p.kind === 'gone', p ? p.f + ' Hz ' + p.before.toFixed(1) + ' -> ' + p.after.toFixed(1) + ' ' + p.kind : JSON.stringify(g.peaks.slice(0, 3)));
  check(g.dir + ': headline text', /better/.test(BA.headline(g)), BA.headline(g));
}
// same lift, no work done: nothing should be called better/worse beyond noise
const same = [run(true, 11, 0.05, 0), run(true, 12, 0.05, 2), run(true, 13, 0.05, 60), run(true, 14, 0.05, 62)];
BA.autoSplit(same).forEach((s, i) => same[i].side = s);
const g2 = BA.compute(same).groups[0], z2 = g2.rows.find(r => r.key === 'a95z');
check('no change: vertical A95 is "same"', z2.verdict === 'same', z2.pct.toFixed(1) + ' % (threshold ' + z2.thr.toFixed(1) + ' %)');
// one side only in a direction
const one = [run(true, 21, 0.05, 0), run(false, 22, 0.05, 2), run(true, 23, 0.05, 60)];
BA.autoSplit(one).forEach((s, i) => one[i].side = s);
const o3 = BA.compute(one); const dn = o3.groups.find(g => g.dir === 'down');
check('a direction with only one side is flagged, not compared', dn && dn.single && /nothing to compare/.test(dn.warnings[0]));
const csv = BA.csv(out, { work: 'Guide shoes replaced' });
check('CSV has header, rows and the peak table', /Before mean/.test(csv) && /Guide shoes replaced/.test(csv) && /,gone/.test(csv), csv.split('\n').length + ' lines');
console.log(fails ? fails + ' FAILED' : 'All Before/After tests passed'); process.exit(fails ? 1 : 0);
