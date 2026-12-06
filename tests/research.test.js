/* Run with Node: node tests/research.test.js — v2.4.0 research module, sensor correction, still measurement, repeatability, experiment log.
 * These check the arithmetic on SIMULATED lifts only; behaviour on a real lift is not verified. Design & Developed by Md. Saiful Islam */
const C = require('../www/js/core.js'), R = require('../www/js/research.js');
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++; }

function addRot(raw, p, k, amp) {            // adds f = k * v(t) to the vertical axis with the exact simulated speed profile
  const tj = p.amax / p.jmax, tc = Math.max(0, p.vmax / p.amax - tj), Tacc = 2 * tj + tc, dAcc = p.vmax * Tacc / 2, tcr = (p.height - 2 * dAcc) / p.vmax, T = 2 * Tacc + tcr;
  const dtp = 0.01, N = Math.floor(T / dtp) + 1, ph = new Float64Array(N);
  const jt = tt => { if (tt < tj) return p.jmax; if (tt < tj + tc) return 0; if (tt < Tacc) return -p.jmax; if (tt < Tacc + tcr) return 0; const u = tt - Tacc - tcr; if (u < tj) return -p.jmax; if (u < tj + tc) return 0; if (u < Tacc) return p.jmax; return 0; };
  let a = 0, v = 0, phs = 0;
  for (let i = 0; i < N; i++) { const t = i * dtp; a += jt(t) * dtp; v += a * dtp; phs += 2 * Math.PI * k * v * dtp; ph[i] = phs; }
  for (let i = 0; i < raw.t.length; i++) { const t = raw.t[i] - raw.truth.still0; if (t < 0 || t > T) continue; raw.az[i] += amp * Math.sin(ph[Math.min(N - 1, Math.floor(t / dtp))]); }
}
const p = { height: 40, vmax: 4, amax: 0.8, jmax: 1.0, rate: 200, baro: false, seed: 3, vibZ: [], vibH: [[1.6, 0.02]], noise: 0.01, joints: { every: 5, offset: 1.3, amp: 0.05 } };
const raw = C.simulateRun(p); addRot(raw, p, 1.75, 0.03);
const res = C.analyze(raw, {}), lift = { roping: 2, sheaveMm: 400, gear: 1, poles: 20, rollerMm: 182, railLen: 5 };
const rs = R.compute(res, lift);

/* order spectrum: a part that turns 1.75 times per metre of travel = roller of d = 1/(pi*1.75) = 182 mm */
const pk = rs.order.peaks.z.filter(q => Math.abs(q.nu - 1.75) / 1.75 < 0.06).sort((a, b) => b.mg - a.mg)[0];
check('order spectrum: a Z peak at 1.75 cycles/m (+-3 %)', pk && Math.abs(pk.nu - 1.75) / 1.75 < 0.03, pk && pk.nu.toFixed(3));
check('order spectrum: equivalent diameter 182 mm (+-5 %)', pk && Math.abs(pk.dEqMm - 182) / 182 < 0.05, pk && pk.dEqMm.toFixed(0));
check('order spectrum: matched to the roller guide', pk && /roller/i.test(pk.match || ''), pk && pk.match);
check('order spectrum: rail joints every 5 m seen at 0.2 cycles/m', rs.order.peaks.z.concat(rs.order.peaks.x, rs.order.peaks.y).some(q => Math.abs(q.nu - 0.2) < 0.02));
/* spectrogram follows the speed */
const sg = rs.spectro; let c = sg.v.findIndex(v => v > 3.9), best = 0, bf = 0;
for (let q = 0; q < sg.nF; q++) { const a = sg.z[c * sg.nF + q]; if (sg.f[q] > 3 && a > best) { best = a; bf = sg.f[q]; } }
check('spectrogram: ridge at 1.75 x speed (7 Hz at 4 m/s, +-0.7 Hz)', Math.abs(bf - 7) < 0.7, bf.toFixed(2) + ' Hz');
check('position map: covers the travel with data', rs.position.h.length > 100 && rs.position.travel > 35, rs.position.travel.toFixed(1) + ' m');
/* start / stop: simulated jerk is 1.0 */
const ss = rs.startstop;
check('start/stop: peak jerk near the simulated 1.0 m/s3 (+-25 %)', ss.jerkStart > 0.75 && ss.jerkStart < 1.25, ss.jerkStart.toFixed(2));
check('start/stop: plateau acceleration near 0.8 (+-8 %)', Math.abs(ss.accel.plateau - 0.8) < 0.07, ss.accel.plateau.toFixed(3));
check('start/stop: no rollback reported on a clean run', !ss.rollback.found);

/* bounce: a 2.2 Hz vertical component must be found, a run without it must not */
{
  const q = Object.assign({}, p, { vibZ: [[2.2, 0.05]], vibH: [] }), r2 = C.analyze(C.simulateRun(q), {}), b = R.compute(r2, lift).bounce;
  check('bounce: found a 2.2 Hz component (median 1.9-2.5 Hz)', b.found && b.fMedian > 1.9 && b.fMedian < 2.5, b.fMedian && b.fMedian.toFixed(2));
  const q0 = Object.assign({}, p, { vibZ: [], vibH: [], noise: 0.003, joints: null }), b0 = R.compute(C.analyze(C.simulateRun(q0), {}), lift).bounce;
  check('bounce: not reported on a quiet run', !b0.found);
}

/* sensor correction scales vibration only */
{
  const a = C.analyze(raw, {}), b = C.analyze(raw, { corr: { z: 0.8, x: 1.25, y: 1 } });
  check('correction: Z A95 x 0.800', Math.abs(b.m.zC.a95 / a.m.zC.a95 - 0.8) < 0.01, (b.m.zC.a95 / a.m.zC.a95).toFixed(3));
  check('correction: X A95 x 1.250', Math.abs(b.m.x.a95 / a.m.x.a95 - 1.25) < 0.01, (b.m.x.a95 / a.m.x.a95).toFixed(3));
  check('correction: speed, jerk and height unchanged', Math.abs(b.m.vPeak - a.m.vPeak) < 1e-9 && Math.abs(b.m.jMax - a.m.jMax) < 1e-9 && Math.abs(b.m.height - a.m.height) < 1e-9);
  const c0 = C.analyze(raw, { corr: { z: 9, x: 'abc', y: 0 } });
  check('correction: invalid factors fall back to 1', Math.abs(c0.m.zC.a95 - a.m.zC.a95) < 1e-9);
  check('correction: CSV states the factors', /sensor correction applied/.test(C.toCSV(b, {})) && !/sensor correction applied/.test(C.toCSV(a, {})));
}

/* still measurement */
{
  const fs = 100, n = 6500, t = [], ax = [], ay = [], az = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < n; i++) { const x = i / fs; t.push(x); ax.push(0.002 * Math.sin(2 * Math.PI * 24.4 * x)); ay.push(0.001 * Math.sin(2 * Math.PI * 7 * x)); az.push(9.80665 + 0.03 * Math.sin(2 * Math.PI * 12.3 * x) + 0.002 * rnd()); }
  const st = R.staticTest({ t: Float64Array.from(t), ax: Float32Array.from(ax), ay: Float32Array.from(ay), az: Float32Array.from(az) }, {});
  const top = st.peaks[0], want = 0.03 / Math.SQRT2 / 9.80665 * 1000;
  check('still test: strongest peak at 12.3 Hz (Z)', top.axis === 'z' && Math.abs(top.f - 12.3) < 0.4, top.f.toFixed(2));
  check('still test: Z rms within 5 % of the sine rms', Math.abs(st.rms.z - want) / want < 0.05, st.rms.z.toFixed(3) + ' vs ' + want.toFixed(3));
  check('still test: steady signal -> low stationarity CV', st.cv < 0.1, st.cv.toFixed(3));
  let bad = false; try { R.staticTest({ t: Float64Array.from(t.slice(0, 500)), ax: Float32Array.from(ax.slice(0, 500)), ay: Float32Array.from(ay.slice(0, 500)), az: Float32Array.from(az.slice(0, 500)) }, {}); } catch (e) { bad = /too short/.test(e.message); }
  check('still test: a short recording gives a clear error', bad);
}

/* repeatability and experiment log */
{
  const items = [10, 12, 11, 13].map(v => ({ summary: { a95z: v } })), r = R.repeatability(items, [{ key: 'a', label: 'A', unit: 'mg', get: x => x.summary.a95z }])[0];
  check('repeatability: mean 11.5, sd 1.29, CV 11.2 %', Math.abs(r.mean - 11.5) < 1e-9 && Math.abs(r.sd - 1.2910) < 1e-3 && Math.abs(r.cv - 11.23) < 0.05, `${r.mean} ${r.sd.toFixed(3)} ${r.cv.toFixed(2)}`);
  check('repeatability: 95 % CI half width = t(3) x sd / sqrt(4) = 2.054', Math.abs(r.ci - 3.182 * 1.2910 / 2) < 0.01, r.ci.toFixed(3));
  const one = R.repeatability([{ summary: { a95z: 5 } }], [{ key: 'a', label: 'A', unit: 'mg', get: x => x.summary.a95z }])[0];
  check('repeatability: one run gives no statistics', one.n === 1 && one.mean === undefined);
  const mk = (id, a, exp) => ({ id, created: id, meta: { date: 'd' + id, exp }, summary: { a95z: a, a95x: 5, a95y: 5, jMax: 1 } });
  const T = R.experimentTable([mk(3, 8, { changes: [{ p: 'Kp', from: '40', to: '55' }] }), mk(1, 12, null), mk(2, 10, { changes: [{ p: 'Kp', from: '30', to: '40' }] }), mk(4, 9, { changes: [{ p: 'Kp', from: '55', to: '60' }, { p: 'Ki', from: '1', to: '2' }] })]);
  check('experiment log: sorted by time, delta against the previous run', T.rows.map(x => x.id).join() === '1,2,3,4' && T.rows[1].d.a95z === -2 && T.rows[2].d.a95z === -2);
  const kp = T.sens.filter(x => x.name === 'Kp')[0];
  check('experiment log: Kp 3 runs, 2 clean (the 2-parameter run is excluded), mean delta -2', kp.runs === 3 && kp.clean === 2 && Math.abs(kp.dZ + 2) < 1e-9, JSON.stringify(kp));
}
console.log(fails ? `\n${fails} test(s) FAILED` : '\nAll research tests passed'); process.exit(fails ? 1 : 0);
