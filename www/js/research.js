/*
 * research.js — Lift Ride Test v2.4.0: deep-study analysis (same code in browser, worker and Node)
 * Design & Developed by Md. Saiful Islam
 *
 *   compute(res, lift)       -> { spectro, order, position, bounce, startstop, parts }   (one ride, from LiftCore.analyze output)
 *   staticTest(raw, opts)    -> machine-room / still measurement: Welch-averaged spectrum of the three axes
 *   repeatability(list)      -> mean, standard deviation, 95 % interval of several runs
 *   experimentTable(items)   -> run-by-run log with parameter changes and the change of each result
 *
 * Everything here gives indications to guide a site check. The phone sees about 0.5-80 Hz.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.LiftResearch = factory(root.LiftCore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  var MG = Core.MG, U = Core.util;
  var AX = ['z', 'x', 'y'];

  function num(v) { var n = parseFloat(v); return isFinite(n) && n > 0 ? n : null; }
  function liftData(d) {
    d = d || {};
    return { roping: num(d.roping) || 1, sheaveMm: num(d.sheaveMm), gear: num(d.gear) || 1, poles: num(d.poles), rollerMm: num(d.rollerMm),
      railLen: num(d.railLen), bracketM: num(d.bracketM) };
  }

  /* Hz per (m/s) for every rotating part we can compute from the lift data; spatial frequency (cycles per metre of car travel) is the same number */
  function partList(D) {
    var p = [];
    if (D.sheaveMm) {
      var ksh = D.roping / (Math.PI * D.sheaveMm / 1000);
      p.push({ id: 'sheave', name: 'Traction sheave', k: ksh });
      if (D.gear > 1.01) p.push({ id: 'motor', name: 'Motor shaft', k: ksh * D.gear });
      if (D.poles) {
        var ke = ksh * D.gear * D.poles / 2;
        p.push({ id: 'elec', name: 'Motor electrical', k: ke });
        p.push({ id: 'ripple', name: 'Torque ripple (6×)', k: 6 * ke });
      }
    }
    if (D.rollerMm) p.push({ id: 'roller', name: 'Roller guide', k: 1 / (Math.PI * D.rollerMm / 1000) });
    return p;
  }

  function median(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[b.length >> 1]; }

  /* ---------------- 1) spectrogram ---------------- */
  function spectrogram(res, parts) {
    var fs = res.fs, S = res.series, s = res.idx.s, e = res.idx.e, win = Math.round(2 * fs), hop = Math.round(0.25 * fs);
    if (e - s < win + hop) return null;
    var fmax = Math.min(res.m.vibHi || 80, 80), dec = 2, cols = [];
    for (var i0 = s; i0 + win <= e + 1; i0 += hop) cols.push(i0);
    var nT = cols.length, probe = U.ampSpectrum(new Float64Array(win), fs), nBin = 0;
    while (nBin < probe.f.length && probe.f[nBin] <= fmax) nBin++;
    var nF = Math.floor(nBin / dec), f = new Float64Array(nF);
    for (var k = 0; k < nF; k++) f[k] = probe.f[k * dec + (dec - 1)] - (probe.f[1] - probe.f[0]) * (dec - 1) / 2;
    var out = { fs: fs, win: win / fs, hop: hop / fs, nT: nT, nF: nF, t: new Float64Array(nT), f: f, v: new Float64Array(nT), pos: new Float64Array(nT), z: new Float32Array(nT * nF), x: new Float32Array(nT * nF), y: new Float32Array(nT * nF), vmax: res.m.vPeak, peak: { z: 0, x: 0, y: 0 } };
    var sigs = { z: S.vz, x: S.vx, y: S.vy };
    cols.forEach(function (i0, c) {
      var mid = i0 + (win >> 1), vs = 0, j;
      for (j = i0; j < i0 + win; j++) vs += Math.abs(S.vd[j]);
      out.t[c] = mid / fs; out.v[c] = vs / win; out.pos[c] = S.posAbs[mid];
      AX.forEach(function (ax) {
        var a = U.ampSpectrum(sigs[ax].subarray(i0, i0 + win), fs).a, arr = out[ax], base = c * nF;
        for (var q = 0; q < nF; q++) {
          var m = 0; for (var u = 0; u < dec; u++) { var w = a[q * dec + u]; if (w > m) m = w; }
          var val = m * MG; arr[base + q] = val; if (val > out.peak[ax]) out.peak[ax] = val;
        }
      });
    });
    out.lines = parts.map(function (p) { return { id: p.id, name: p.name, k: p.k }; });
    return out;
  }

  /* ---------------- 2) position-domain ("order") spectrum ---------------- */
  function peaksOf(nu, a, lo, hi, count) {
    var pk = [];
    for (var i = 1; i < nu.length - 1; i++) {
      if (nu[i] < lo || nu[i] > hi) continue;
      if (a[i] > a[i - 1] && a[i] >= a[i + 1]) pk.push({ nu: nu[i], mg: a[i] });
    }
    pk.sort(function (p, q) { return q.mg - p.mg; });
    var kept = [];
    pk.forEach(function (p) { if (kept.length < count && !kept.some(function (q) { return Math.abs(q.nu - p.nu) < 0.05 * Math.max(p.nu, q.nu); })) kept.push(p); });
    return kept;
  }
  function orderSpectrum(res, D, parts) {
    var S = res.series, m = res.m, fs = res.fs, b1 = res.idx.b1, b2 = res.idx.b2, vpk = m.vPeak;
    if (!(vpk > 0.3) || m.travel < 6) return null;
    var dir = m.direction === 'up' ? 1 : -1, tv0 = Math.round(m.tMotion0 * fs), idxs = [], pr = -1e9, p, i;
    for (i = b1; i <= b2; i++) {
      if (S.vd[i] < 0.4 * vpk) continue;
      p = dir * (S.h[i] - S.h[tv0]); if (p <= pr) continue; pr = p; idxs.push(i);
    }
    if (idxs.length < 50) return null;
    var p0 = dir * (S.h[idxs[0]] - S.h[tv0]), p1 = pr, dx = Math.max(0.002, vpk / fs), nG = Math.floor((p1 - p0) / dx);
    if (nG < 256 || (p1 - p0) < 5) return null;
    var pos = new Float64Array(idxs.length); for (i = 0; i < idxs.length; i++) pos[i] = dir * (S.h[idxs[i]] - S.h[tv0]);
    var sigs = { z: S.vz, x: S.vx, y: S.vy }, out = { dx: dx, length: p1 - p0, nu: [], z: [], x: [], y: [], peaks: { z: [], x: [], y: [] }, markers: [], vMean: 0 };
    var vsum = 0; for (i = 0; i < idxs.length; i++) vsum += S.vd[idxs[i]]; out.vMean = vsum / idxs.length;
    var spec = {};
    AX.forEach(function (ax) {
      var g = new Float64Array(nG), j = 0, sg = sigs[ax];
      for (var q = 0; q < nG; q++) {
        var pq = p0 + q * dx; while (j < idxs.length - 2 && pos[j + 1] < pq) j++;
        var u = (pq - pos[j]) / Math.max(1e-9, pos[j + 1] - pos[j]); u = Math.min(1, Math.max(0, u));
        g[q] = sg[idxs[j]] + (sg[idxs[j + 1]] - sg[idxs[j]]) * u;
      }
      spec[ax] = U.ampSpectrum(g, 1 / dx);
    });
    var nuNyq = 1 / (2 * dx), nuMax = Math.min(nuNyq * 0.8, Math.max(4, 80 / Math.max(0.5, out.vMean)));
    var n = spec.z.f.length, step = Math.max(1, Math.floor(n / 800));
    for (i = 0; i < n && spec.z.f[i] <= nuMax; i += step) {
      var mz = 0, mx = 0, my = 0;
      for (var u2 = i; u2 < Math.min(i + step, n); u2++) { mz = Math.max(mz, spec.z.a[u2]); mx = Math.max(mx, spec.x.a[u2]); my = Math.max(my, spec.y.a[u2]); }
      out.nu.push(spec.z.f[i]); out.z.push(mz * MG); out.x.push(mx * MG); out.y.push(my * MG);
    }
    out.nuMax = nuMax;
    // markers: where parts and shaft items should show (cycles per metre of car travel)
    parts.forEach(function (pt) { out.markers.push({ id: pt.id, name: pt.name, nu: pt.k }); });
    if (D.railLen) out.markers.push({ id: 'rail', name: 'Rail joints (' + D.railLen + ' m)', nu: 1 / D.railLen });
    if (D.bracketM) out.markers.push({ id: 'bracket', name: 'Brackets (' + D.bracketM + ' m)', nu: 1 / D.bracketM });
    AX.forEach(function (ax) {
      peaksOf(out.nu, out[ax], 0.15, nuMax, 5).forEach(function (pk) {
        var hit = out.markers.filter(function (mk) { for (var h = 1; h <= 3; h++) if (Math.abs(mk.nu * h - pk.nu) <= Math.max(0.03, 0.05 * pk.nu)) { pk.harm = h; return true; } return false; });
        out.peaks[ax].push({ nu: pk.nu, mg: pk.mg, dEqMm: 1000 / (Math.PI * pk.nu), match: hit.length ? hit[0].name + (pk.harm > 1 ? ' ×' + pk.harm : '') : null, perHz: pk.nu * out.vMean });
      });
    });
    return out;
  }

  /* ---------------- 3) vibration against height ("position map") ---------------- */
  function positionMap(res) {
    var S = res.series, m = res.m, fs = res.fs, vpk = m.vPeak;
    if (m.travel < 2 || !(vpk > 0.2)) return null;
    var dx = 0.1, G = Math.floor(m.travel / dx) + 1, env = {}, has = new Uint8Array(G), i;
    AX.forEach(function (ax) { env[ax] = new Float64Array(G); });
    var sigs = { z: S.vz, x: S.vx, y: S.vy };
    for (i = res.idx.b1; i <= res.idx.b2; i++) {
      if (Math.abs(S.vd[i]) < 0.4 * vpk) continue;
      var g = Math.min(G - 1, Math.max(0, Math.round(S.posAbs[i] / dx)));
      has[g] = 1;
      AX.forEach(function (ax) { var a = Math.abs(sigs[ax][i]); if (a > env[ax][g]) env[ax][g] = a; });
    }
    var out = { dx: dx, travel: m.travel, dir: m.direction, h: [], z: [], x: [], y: [], medians: {} };
    for (i = 0; i < G; i++) {
      out.h.push(i * dx);
      AX.forEach(function (ax) { out[ax].push(has[i] ? env[ax][i] * MG : null); });
    }
    AX.forEach(function (ax) { out.medians[ax] = median(out[ax].filter(function (v) { return v !== null; })); });
    return out;
  }

  /* ---------------- 4) bounce frequency against height ---------------- */
  function bounceVsHeight(sg) {
    if (!sg) return null;
    var nF = sg.nF, lo = 0, hi = 0, i;
    while (lo < nF && sg.f[lo] < 1.0) lo++;
    hi = lo; while (hi < nF && sg.f[hi] <= 5) hi++;
    if (hi - lo < 4) return null;
    var pts = [], all = [];
    for (var c = 0; c < sg.nT; c++) {
      if (sg.v[c] < 0.6 * sg.vmax) continue;
      var base = c * nF, best = -1, bi = lo, band = [];
      for (i = lo; i < hi; i++) { var a = sg.z[base + i]; band.push(a); if (a > best) { best = a; bi = i; } }
      var med = median(band);
      var edge = bi <= lo + 1, loc = bi > lo && bi < hi - 1 && best > sg.z[base + bi - 1] && best >= sg.z[base + bi + 1];
      var valid = !edge && loc && best >= 1.0 && best >= 2.5 * med;
      all.push({ pos: sg.pos[c], t: sg.t[c], f: sg.f[bi], mg: best, valid: valid });
      if (valid) pts.push({ pos: sg.pos[c], t: sg.t[c], f: sg.f[bi], mg: best });
    }
    if (all.length < 3) return null;
    var out = { all: all, pts: pts, n: pts.length, nAll: all.length, found: pts.length >= Math.max(5, 0.3 * all.length), fMedian: null, slope: null, fMin: null, fMax: null };
    if (pts.length >= 3) {
      var fs2 = pts.map(function (p) { return p.f; }), mp = 0, mf = 0;
      pts.forEach(function (p) { mp += p.pos; mf += p.f; }); mp /= pts.length; mf /= pts.length;
      var sxy = 0, sxx = 0; pts.forEach(function (p) { sxy += (p.pos - mp) * (p.f - mf); sxx += (p.pos - mp) * (p.pos - mp); });
      out.slope = sxx > 0 ? sxy / sxx : 0;                  // Hz per metre of height
      out.fMedian = median(fs2); out.fMin = Math.min.apply(null, fs2); out.fMax = Math.max.apply(null, fs2);
      var sd = 0; fs2.forEach(function (v) { sd += (v - mf) * (v - mf); }); out.fSd = Math.sqrt(sd / fs2.length);
      out.varies = Math.abs(out.slope) * res_travel(sg) > 0.5 * Math.max(0.3, out.fMedian * 0.15) && Math.abs(out.slope) * res_travel(sg) > 0.3;
    }
    return out;
  }
  function res_travel(sg) { var mx = 0, mn = 1e9; for (var i = 0; i < sg.nT; i++) { if (sg.pos[i] > mx) mx = sg.pos[i]; if (sg.pos[i] < mn) mn = sg.pos[i]; } return mx - mn; }

  /* ---------------- 5) start and stop ---------------- */
  function startStop(res) {
    var S = res.series, m = res.m, fs = res.fs, dir = m.direction === 'up' ? 1 : -1, vpk = m.vPeak, n = res.t.length;
    var tv0 = Math.round(m.tMotion0 * fs), tv1 = Math.round(m.tMotion1 * fs), s = res.idx.s, e = res.idx.e, mid = Math.floor((tv0 + tv1) / 2), i;
    if (!(vpk > 0.2) || tv1 - tv0 < 2 * fs) return null;
    var aPl = m.aA95, dPl = m.dA95, out = {};
    // ramp times of the acceleration profile (10 % - 90 % of the plateau) and the jerk they imply
    function ramp(sign, pl, from, to, up) {
      if (!(pl > 0.05)) return null;
      var q, p90 = -1;
      from = Math.max(0, from); to = Math.min(n - 1, to);
      if (up) {
        for (q = from; q <= to; q++) if (sign * S.afl[q] >= 0.9 * pl) { p90 = q; break; }
        if (p90 < 0) return null;
        var a = p90; while (a > from && sign * S.afl[a] > 0.1 * pl) a--;
        if (p90 <= a) return null; var t = (p90 - a) / fs; return { t: t, jerk: 0.8 * pl / t };
      }
      for (q = to; q >= from; q--) if (sign * S.afl[q] >= 0.9 * pl) { p90 = q; break; }
      if (p90 < 0) return null;
      var b = p90; while (b < to && sign * S.afl[b] > 0.1 * pl) b++;
      if (b <= p90) return null; var t2 = (b - p90) / fs; return { t: t2, jerk: 0.8 * pl / t2 };
    }
    var iTop = tv0; for (i = tv0; i <= mid; i++) if (S.vd[i] >= 0.95 * vpk) { iTop = i; break; }
    var iBot = tv1; for (i = tv1; i >= mid; i--) if (S.vd[i] >= 0.95 * vpk) { iBot = i; break; }
    var w2 = Math.round(2.5 * fs);
    out.accel = { plateau: aPl, rampIn: ramp(1, aPl, tv0 - fs, Math.min(mid, iTop), true), rampOut: ramp(1, aPl, tv0 - fs, Math.min(mid, iTop + w2), false), tTo95: (iTop - tv0) / fs };
    out.decel = { plateau: dPl, rampIn: ramp(-1, dPl, Math.max(mid, iBot - w2), tv1 + fs, true), rampOut: ramp(-1, dPl, Math.max(mid, iBot - w2), tv1 + fs, false), tFrom95: (tv1 - iBot) / fs };
    // peak jerk close to the start and to the stop
    function maxAbs(a, i0, i1) { var mx = 0; for (var q = Math.max(0, i0); q <= Math.min(n - 1, i1); q++) if (Math.abs(a[q]) > mx) mx = Math.abs(a[q]); return mx; }
    out.jerkStart = maxAbs(S.jerk, tv0 - Math.round(0.5 * fs), tv0 + Math.round(3 * fs));
    out.jerkStop = maxAbs(S.jerk, tv1 - Math.round(3 * fs), tv1 + Math.round(0.5 * fs));
    // jolts before the car moves (brake lift, start torque) and after it stops (brake drop)
    var hiF = Math.min(res.m.vibHi || 80, fs / 2.5), jz = U.bandpass(S.vz, 3, hiF, fs), jx = U.bandpass(S.vx, 3, hiF, fs), jy = U.bandpass(S.vy, 3, hiF, fs);
    out.joltStart = 2 * maxAbs(jz, tv0 - fs, tv0) * MG;
    out.joltStop = 2 * maxAbs(jz, tv1, Math.min(e, tv1 + fs)) * MG;
    out.joltStartH = 2 * Math.max(maxAbs(jx, tv0 - fs, tv0), maxAbs(jy, tv0 - fs, tv0)) * MG;
    out.joltStopH = 2 * Math.max(maxAbs(jx, tv1, Math.min(e, tv1 + fs)), maxAbs(jy, tv1, Math.min(e, tv1 + fs))) * MG;
    var cs = [], cm = Math.round(fs * 0.5); for (i = Math.max(s, tv0 + 2 * fs); i < Math.min(e, tv1 - 2 * fs); i += cm) { var mm = 0; for (var q2 = i; q2 < Math.min(i + cm, n); q2++) if (Math.abs(jz[q2]) > mm) mm = Math.abs(jz[q2]); cs.push(2 * mm * MG); }
    out.steadyZ = median(cs);
    // creep: time and distance from the last pass of 0.1 m/s to standstill
    var ic = tv1; for (i = tv1; i >= iBot; i--) if (S.vd[i] >= 0.1) { ic = i; break; }
    out.creep = { t: (tv1 - ic) / fs, d: Math.abs(dir * (S.h[tv1] - S.h[ic])), v: 0.1 };
    // rollback: movement against the travel direction right after the brake opens
    var rbMin = 0, rbEnd = Math.min(e, tv0 + Math.round(1.5 * fs));
    for (i = Math.max(s, tv0 - Math.round(0.5 * fs)); i <= rbEnd; i++) if (S.vd[i] < rbMin) rbMin = S.vd[i];
    var hMin = 0; for (i = Math.max(s, tv0 - Math.round(1.0 * fs)); i <= rbEnd; i++) { var hp = dir * (S.h[i] - S.h[tv0]); if (hp < hMin) hMin = hp; }
    out.rollback = { v: -rbMin, d: -hMin, found: -rbMin > 0.03 && -hMin > 0.002 };
    out.tStart = tv0 / fs; out.tStop = tv1 / fs;
    return out;
  }

  function compute(res, lift) {
    var D = liftData(lift), parts = partList(D);
    var out = { version: 1, parts: parts, lift: { sheave: !!D.sheaveMm, roller: !!D.rollerMm, railLen: D.railLen, bracketM: D.bracketM } };
    out.spectro = spectrogram(res, parts);
    out.order = orderSpectrum(res, D, parts);
    out.position = positionMap(res);
    out.bounce = bounceVsHeight(out.spectro);
    out.startstop = startStop(res);
    return out;
  }

  /* ---------------- machine-room / still measurement ---------------- */
  function staticTest(raw, opts) {
    opts = opts || {};
    var n0 = raw.t.length; if (n0 < 400) throw new Error('The recording is too short. Record at least 30 seconds.');
    var rate = U.medianRate(raw.t), fs = rate >= 180 ? 200 : rate >= 90 ? 100 : 50, t0 = raw.t[0], T = raw.t[n0 - 1] - t0, warn = [];
    var skipA = 3, skipB = T > 20 ? 0.5 : 0;
    var n = Math.floor(T * fs) + 1;
    var ax = U.resample(raw.t, raw.ax, t0, fs, n), ay = U.resample(raw.t, raw.ay, t0, fs, n), az = U.resample(raw.t, raw.az, t0, fs, n);
    var i0 = Math.floor(skipA * fs), i1 = n - 1 - Math.floor(skipB * fs);
    if (i1 - i0 < 20 * fs) throw new Error('The recording is too short. Record at least 30 seconds after the 3-second start.');
    var gx = U.mean(ax, i0, i1), gy = U.mean(ay, i0, i1), gz = U.mean(az, i0, i1), gm = Math.sqrt(gx * gx + gy * gy + gz * gz);
    if (gm < 8.5 || gm > 11) warn.push('Gravity reading is unusual (' + gm.toFixed(2) + ' m/s2). Check the phone.');
    var ux = gx / gm, uy = gy / gm, uz = gz / gm;
    var e1x = 1 - ux * ux, e1y = -ux * uy, e1z = -ux * uz, e1n = Math.sqrt(e1x * e1x + e1y * e1y + e1z * e1z);
    if (e1n < 0.2) { e1x = -uy * ux; e1y = 1 - uy * uy; e1z = -uy * uz; e1n = Math.sqrt(e1x * e1x + e1y * e1y + e1z * e1z); }
    e1x /= e1n; e1y /= e1n; e1z /= e1n;
    var e2x = uy * e1z - uz * e1y, e2y = uz * e1x - ux * e1z, e2z = ux * e1y - uy * e1x;
    var N = i1 - i0 + 1, sig = { z: new Float64Array(N), x: new Float64Array(N), y: new Float64Array(N) }, i;
    for (i = 0; i < N; i++) {
      var q = i0 + i;
      sig.z[i] = ax[q] * ux + ay[q] * uy + az[q] * uz;
      sig.x[i] = ax[q] * e1x + ay[q] * e1y + az[q] * e1z;
      sig.y[i] = ax[q] * e2x + ay[q] * e2y + az[q] * e2z;
    }
    var dur = N / fs, fHi = Math.min(opts.fHi || 80, fs / 2.5), seg = Math.round(4 * fs), hop = seg >> 1, nSeg = 0;
    var avgMs = {}, mean = {}, k;
    AX.forEach(function (a) { var m = U.mean(sig[a], 0, N); mean[a] = m; for (var q = 0; q < N; q++) sig[a][q] -= m; });
    var f = null;
    AX.forEach(function (a) {
      var acc = null, cnt = 0;
      for (var st = 0; st + seg <= N; st += hop) {
        var sp = U.msSpectrum(sig[a].subarray(st, st + seg), fs, true);
        if (!acc) { acc = new Float64Array(sp.ms.length); f = sp.f; }
        for (k = 0; k < acc.length; k++) acc[k] += sp.ms[k];
        cnt++;
      }
      for (k = 0; k < acc.length; k++) acc[k] /= cnt;
      avgMs[a] = acc; nSeg = cnt;
    });
    var out = { fs: fs, duration: dur, segments: nSeg, resolution: f[1] - f[0], fHi: fHi, warnings: warn, gravity: gm };
    // rms over 1-fHi Hz per axis (mg) and total
    out.rms = {}; var tot = 0;
    AX.forEach(function (a) { var s = 0; for (k = 0; k < f.length; k++) if (f[k] >= 1 && f[k] <= fHi) s += avgMs[a][k]; out.rms[a] = Math.sqrt(s) * MG; tot += s; });
    out.rms.total = Math.sqrt(tot) * MG;
    // narrow-band spectrum, max-pooled to at most ~700 points; band rms uses +-1 bin around a peak
    var step = Math.max(1, Math.floor(f.length / 700)), nb = { f: [], z: [], x: [], y: [] };
    for (k = 0; k < f.length && f[k] <= fHi; k += step) {
      nb.f.push(f[k]);
      AX.forEach(function (a) { var mx = 0; for (var u = k; u < Math.min(k + step, f.length); u++) if (avgMs[a][u] > mx) mx = avgMs[a][u]; nb[a].push(Math.sqrt(mx) * MG); });
    }
    out.nb = nb;
    out.thirdOctave = {}; var fc = null;
    AX.forEach(function (a) { var tO = Core.util.thirdOctave({ f: f, ms: avgMs[a] }, fHi); fc = tO.fc; out.thirdOctave[a] = Array.from(tO.rms, function (v) { return v * MG; }); });
    out.thirdOctave.fc = fc;
    var peaks = [];
    AX.forEach(function (a) {
      var arr = avgMs[a], cand = [];
      for (k = 2; k < f.length - 2; k++) {
        if (f[k] < 1 || f[k] > fHi) continue;
        if (arr[k] > arr[k - 1] && arr[k] >= arr[k + 1]) cand.push({ axis: a, f: f[k], mg: Math.sqrt(arr[k - 1] + arr[k] + arr[k + 1]) * MG });
      }
      cand.sort(function (p, q) { return q.mg - p.mg; });
      var kept = []; cand.forEach(function (c) { if (kept.length < 4 && !kept.some(function (z) { return Math.abs(z.f - c.f) < 0.8; })) kept.push(c); });
      peaks = peaks.concat(kept);
    });
    peaks.sort(function (p, q) { return q.mg - p.mg; }); out.peaks = peaks.slice(0, 8);
    // stationarity: rms of the vertical axis in 5 s blocks, and a sign of the phone being touched
    var blk = Math.round(5 * fs), br = [];
    for (var b = 0; b + blk <= N; b += blk) { var sq = 0; for (i = b; i < b + blk; i++) sq += sig.z[i] * sig.z[i] + sig.x[i] * sig.x[i] + sig.y[i] * sig.y[i]; br.push(Math.sqrt(sq / blk) * MG); }
    out.blocks = br;
    if (br.length >= 3) {
      var mb = br.reduce(function (p, q) { return p + q; }, 0) / br.length, sd = Math.sqrt(br.reduce(function (p, q) { return p + (q - mb) * (q - mb); }, 0) / br.length);
      out.cv = mb > 0 ? sd / mb : 0;
      if (out.cv > 0.4) warn.push('The vibration level changes a lot between 5-second blocks (' + Math.round(out.cv * 100) + ' %). The machine speed or load may have changed, or the phone was touched.');
    }
    if (dur < 60) warn.push('Only ' + dur.toFixed(0) + ' s were used. 60 s or more gives a smoother average.');
    out.note = 'The phone sampling rate is ' + fs + ' Hz, so only 1-' + fHi.toFixed(0) + ' Hz is shown. Bearing, gear-mesh and inverter frequencies above this are not visible.';
    return out;
  }

  /* ---------------- repeatability ---------------- */
  var TQ = [0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093, 2.086];
  function tcrit(df) { return df < 1 ? NaN : df <= 20 ? TQ[df] : 1.96; }
  function repeatability(items, keys) {
    var rows = [];
    keys.forEach(function (k) {
      var v = items.map(function (it) { return k.get(it); }).filter(function (x) { return x !== null && x !== undefined && isFinite(x); });
      if (v.length < 2) { rows.push({ key: k.key, label: k.label, unit: k.unit, n: v.length }); return; }
      var mean = v.reduce(function (p, q) { return p + q; }, 0) / v.length;
      var sd = Math.sqrt(v.reduce(function (p, q) { return p + (q - mean) * (q - mean); }, 0) / (v.length - 1));
      var half = tcrit(v.length - 1) * sd / Math.sqrt(v.length);
      rows.push({ key: k.key, label: k.label, unit: k.unit, n: v.length, mean: mean, sd: sd, cv: mean !== 0 ? Math.abs(sd / mean) * 100 : null, min: Math.min.apply(null, v), max: Math.max.apply(null, v), ci: half, dp: k.dp });
    });
    return rows;
  }

  /* ---------------- experiment log (drive parameters) ---------------- */
  var EXP_KEYS = [
    { key: 'a95z', label: 'A95 Z', get: function (s) { return s.a95z; } },
    { key: 'a95x', label: 'A95 X', get: function (s) { return s.a95x; } },
    { key: 'a95y', label: 'A95 Y', get: function (s) { return s.a95y; } },
    { key: 'jMax', label: 'Jerk', get: function (s) { return s.jMax; } }
  ];
  /* items: [{id, created, meta:{exp:{changes:[{p,from,to}], note}, ...}, summary}] of ONE lift and ONE direction, in any order.
   * returns {rows: chronological rows with the change against the previous run, sens: per-parameter summary} */
  function experimentTable(items) {
    var list = items.slice().sort(function (a, b) { return a.created - b.created; }), rows = [], prev = null;
    list.forEach(function (it) {
      var s = it.summary || {}, ex = (it.meta && it.meta.exp) || null, ch = ex && ex.changes ? ex.changes.filter(function (c) { return c && c.p; }) : [];
      var row = { id: it.id, created: it.created, date: it.meta && it.meta.date, changes: ch, note: ex && ex.note || '', s: s, d: null };
      if (prev) { row.d = {}; EXP_KEYS.forEach(function (k) { var a = k.get(s), b = k.get(prev.s || {}); row.d[k.key] = (a !== null && a !== undefined && b !== null && b !== undefined && isFinite(a) && isFinite(b)) ? a - b : null; }); }
      rows.push(row); prev = row;
    });
    // per parameter: only runs where exactly that one parameter changed give a clean effect
    var sens = {};
    rows.forEach(function (r) {
      if (!r.d || !r.changes.length) return;
      r.changes.forEach(function (c) {
        var key = String(c.p).trim().toLowerCase(), o = sens[key] || (sens[key] = { name: String(c.p).trim(), runs: 0, clean: 0, d: { a95z: [], a95x: [], a95y: [], jMax: [] } });
        o.runs++;
        if (r.changes.length === 1) { o.clean++; EXP_KEYS.forEach(function (k) { if (r.d[k.key] !== null) o.d[k.key].push(r.d[k.key]); }); }
      });
    });
    var sensList = Object.keys(sens).map(function (k) {
      var o = sens[k], avg = function (a) { return a.length ? a.reduce(function (p, q) { return p + q; }, 0) / a.length : null; };
      return { name: o.name, runs: o.runs, clean: o.clean, dZ: avg(o.d.a95z), dX: avg(o.d.a95x), dY: avg(o.d.a95y), dJ: avg(o.d.jMax) };
    });
    return { rows: rows, sens: sensList, keys: EXP_KEYS.map(function (k) { return { key: k.key, label: k.label }; }) };
  }

  return { compute: compute, spectrogram: spectrogram, orderSpectrum: orderSpectrum, positionMap: positionMap, bounceVsHeight: bounceVsHeight, startStop: startStop,
    staticTest: staticTest, repeatability: repeatability, experimentTable: experimentTable, partList: partList, liftData: liftData };
});
