/* drift.test.js — v2.4.3: accelerometer zero-point wander during the steady part must not inflate speed / height.
   Reproduces the Realme 8 case (Varendra L3, 1.0 m/s, 39.2 m): the zero point moves by about -0.03 m/s2 a few
   seconds into the steady part. Before v2.4.3 this gave +20..30 % speed on UP runs. Design & Developed by Md. Saiful Islam */
const C = require('../www/js/core.js');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
for (const up of [true, false]) for (const wander of [-0.03, 0.03]) {
  const raw = C.simulateRun({ height: 39.2, vmax: 1.0, amax: 0.5, jmax: 0.5, up, baro: false, rate: 200, seed: 11, still0: 6, still1: 6 });
  const g = raw.truth, tS = g.still0 + g.Tacc + 8;              // wander starts 8 s into the steady part, ramps over 4 s
  // add the wander along gravity (the simulated phone lies nearly flat, so az carries it)
  for (let i = 0; i < raw.t.length; i++) { const k = Math.min(1, Math.max(0, (raw.t[i] - tS) / 4)); raw.az[i] += wander * k; }
  const r = C.analyze(raw, {}), m = r.m, lab = (up ? 'UP' : 'DOWN') + ' wander ' + wander;
  const eH = Math.abs(Math.abs(m.height) - 39.2) / 39.2 * 100, eV = Math.abs(m.vPeak - 1.0) * 100;
  check(lab + ': piecewise method used', m.speedMethod === 'piecewise', m.speedMethod);
  check(lab + ': height within 6 %', eH <= 6, Math.abs(m.height).toFixed(2) + ' m (' + eH.toFixed(1) + ' %)');
  check(lab + ': max speed within 6 %', eV <= 6, m.vPeak.toFixed(3) + ' m/s');
}
// a clean ride must stay as accurate as before
{ const raw = C.simulateRun({ height: 39.2, vmax: 1.0, amax: 0.5, jmax: 0.5, up: true, baro: false, rate: 200, seed: 3 });
  const m = C.analyze(raw, {}).m; check('clean ride: height within 1.5 %', Math.abs(Math.abs(m.height) - 39.2) / 39.2 <= 0.015, Math.abs(m.height).toFixed(2));
  check('clean ride: max speed within 2 %', Math.abs(m.vPeak - 1) <= 0.02, m.vPeak.toFixed(3)); }
console.log(fails ? fails + ' FAILED' : 'All drift tests passed'); process.exit(fails ? 1 : 0);
