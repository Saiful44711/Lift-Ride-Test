/* ba.js — v2.5.0: Before / After comparison logic (pure, no DOM). Design & Developed by Md. Saiful Islam
   Input:  items = [{ side: 'before'|'after', meta, res, created }]  (ride records already analysed)
   Output: { groups: [ { dir, before:[items], after:[items], rows, peaks, spec, warnings, tally } ], warnings }
   Runs are compared UP with UP and DOWN with DOWN. Each side may hold several runs: their mean is used, and the
   run-to-run scatter sets how big a change must be before it is called real (never less than 5 %). */
(function (root) {
  'use strict';

  // key, label, unit, decimals, lower-is-better (true) / neutral (null), getter
  var METRICS = [
    ['a95z', 'Vertical vibration A95 (Z)', 'mg', 1, true, function (m) { return m.zC && m.zC.a95; }, 'Z'],
    ['a95x', 'Horizontal vibration A95 (X)', 'mg', 1, true, function (m) { return m.x && m.x.a95; }, 'H'],
    ['a95y', 'Horizontal vibration A95 (Y)', 'mg', 1, true, function (m) { return m.y && m.y.a95; }, 'H'],
    ['maxz', 'Vertical vibration max (Z)', 'mg', 1, true, function (m) { return m.zC && m.zC.max; }, 'Z'],
    ['maxx', 'Horizontal vibration max (X)', 'mg', 1, true, function (m) { return m.x && m.x.max; }, 'H'],
    ['maxy', 'Horizontal vibration max (Y)', 'mg', 1, true, function (m) { return m.y && m.y.max; }, 'H'],
    ['jmax', 'Max jerk', 'm/s³', 2, true, function (m) { return m.jMax; }],
    ['amax', 'Max acceleration', 'm/s²', 2, null, function (m) { return m.aMax; }],
    ['dmax', 'Max deceleration', 'm/s²', 2, null, function (m) { return m.dMax; }],
    ['v95', 'Speed V95', 'm/s', 2, null, function (m) { return m.v95ok === false ? m.vPeak : m.v95; }],
    ['ride', 'Ride time', 's', 1, null, function (m) { return m.rideTime; }],
    ['snd', 'Sound, run max', 'dB(A)', 1, true, null]
  ];

  function num(v) { return v === null || v === undefined || !isFinite(v) ? null : +v; }
  function stats(a) {
    a = a.filter(function (v) { return v !== null; });
    if (!a.length) return { n: 0, mean: null, sd: null };
    var m = a.reduce(function (s, v) { return s + v; }, 0) / a.length, sd = 0;
    if (a.length > 1) sd = Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1));
    return { n: a.length, mean: m, sd: a.length > 1 ? sd : null };
  }
  function getVal(it, mt) {
    if (mt[0] === 'snd') return num(it.res.sound && it.res.sound.run ? it.res.sound.run.max : null);
    return num(mt[5](it.res.m));
  }
  function whenOf(it) {
    var d = it.meta && it.meta.date ? Date.parse(String(it.meta.date).replace(' ', 'T')) : NaN;
    return isFinite(d) ? d : (it.created || 0);
  }

  /* Split runs into before / after at the largest time gap (work is usually done between two groups of runs). */
  function autoSplit(items) {
    var s = items.slice().sort(function (a, b) { return whenOf(a) - whenOf(b); });
    if (s.length < 2) return s.map(function (it) { return 'before'; });
    var gi = 0, gmax = -1;
    for (var i = 1; i < s.length; i++) { var g = whenOf(s[i]) - whenOf(s[i - 1]); if (g > gmax) { gmax = g; gi = i; } }
    var sideOf = new Map(); s.forEach(function (it, k) { sideOf.set(it, k < gi ? 'before' : 'after'); });
    return items.map(function (it) { return sideOf.get(it); });
  }

  /* averaged narrow-band spectrum of one side on a common 0.25 Hz grid */
  var GRID = (function () { var g = []; for (var f = 0.5; f <= 80 + 1e-9; f += 0.25) g.push(+f.toFixed(2)); return g; })();
  function interp(fx, fy, f) {
    if (!fx || !fx.length || f < fx[0] || f > fx[fx.length - 1]) return null;
    var lo = 0, hi = fx.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (fx[mid] <= f) lo = mid; else hi = mid; }
    var t = fx[hi] === fx[lo] ? 0 : (f - fx[lo]) / (fx[hi] - fx[lo]);
    return fy[lo] + t * (fy[hi] - fy[lo]);
  }
  function avgSpec(list, ax) {
    var sp = list.map(function (it) { return it.res.spectrum && it.res.spectrum.nb; }).filter(function (s) { return s && s.f && s.f.length; });
    if (!sp.length) return null;
    var y = GRID.map(function (f) {
      var vals = sp.map(function (s) {
        // peak-hold over +-0.25 Hz so that a slightly different resolution does not hide a peak
        var best = null; for (var d = -0.25; d <= 0.25 + 1e-9; d += 0.125) { var v = interp(s.f, s[ax], f + d); if (v !== null && (best === null || v > best)) best = v; }
        return best;
      }).filter(function (v) { return v !== null; });
      return vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : 0;
    });
    return { f: GRID, y: y };
  }
  function topPeaks(s, k) {
    if (!s) return [];
    var y = s.y, med = y.slice().sort(function (a, b) { return a - b; })[y.length >> 1] || 0, out = [];
    for (var i = 2; i < y.length - 2; i++) if (y[i] >= y[i - 1] && y[i] >= y[i + 1] && y[i] >= y[i - 2] && y[i] >= y[i + 2] && y[i] > 2.5 * med && y[i] > 0.3) out.push({ f: s.f[i], mg: y[i] });
    out.sort(function (a, b) { return b.mg - a.mg; });
    var kept = [];
    out.forEach(function (p) { if (kept.length < k && !kept.some(function (q) { return Math.abs(q.f - p.f) <= Math.max(0.5, 0.06 * p.f); })) kept.push(p); });
    return kept;
  }
  function ampNear(s, f) {
    var tol = Math.max(0.5, 0.06 * f), best = 0;
    for (var i = 0; i < s.f.length; i++) if (Math.abs(s.f[i] - f) <= tol && s.y[i] > best) best = s.y[i];
    return best;
  }
  /* which frequency peaks went away, appeared or changed */
  function peakChanges(B, A) {
    var res = [];
    [['z', 'Z'], ['x', 'X'], ['y', 'Y']].forEach(function (q) {
      var sb = B[q[0]], sa = A[q[0]]; if (!sb || !sa) return;
      var cand = topPeaks(sb, 4).concat(topPeaks(sa, 4)), seen = [];
      cand.forEach(function (p) {
        if (seen.some(function (f) { return Math.abs(f - p.f) <= Math.max(0.5, 0.06 * p.f); })) return; seen.push(p.f);
        var b = ampNear(sb, p.f), a = ampNear(sa, p.f), big = Math.max(a, b);
        if (big < 0.5) return;
        var kind = a <= 0.5 * b ? 'gone' : b <= 0.5 * a ? 'new' : Math.abs(a - b) / big < 0.2 ? 'same' : (a < b ? 'lower' : 'higher');
        res.push({ axis: q[1], f: p.f, before: b, after: a, kind: kind });
      });
    });
    var pri = { gone: 0, 'new': 0, lower: 1, higher: 1, same: 2 };
    res.sort(function (p, q) { return (pri[p.kind] - pri[q.kind]) || (Math.max(q.before, q.after) - Math.max(p.before, p.after)); });
    var same = 0; res = res.filter(function (p) { return p.kind !== 'same' || ++same <= 2; });
    return res.slice(0, 8);
  }

  function compute(items) {
    var warnings = [], groups = [];
    var rides = items.filter(function (it) { return it.res && it.res.m && (!it.meta || it.meta.kind !== 'door' && it.meta.kind !== 'static'); });
    if (rides.length < items.length) warnings.push('Door tests and still measurements are left out; only ride runs are compared.');
    // v2.5.3: the lift ID decides; building names like "Varendra L7 before" / "... After" may differ for the same lift
    var lifts = {}; rides.forEach(function (it) { var id = String(it.meta.lift || '').trim().toLowerCase(); lifts[id || ('b:' + (it.meta.building || ''))] = 1; });
    if (Object.keys(lifts).length > 1) warnings.push('The runs come from more than one lift (building / lift ID). The comparison is only fair for one lift.');
    ['up', 'down'].forEach(function (dir) {
      var g = rides.filter(function (it) { return it.res.m.direction === dir; });
      var bef = g.filter(function (it) { return it.side === 'before'; }), aft = g.filter(function (it) { return it.side === 'after'; });
      if (!bef.length && !aft.length) return;
      var gw = [];
      if (!bef.length || !aft.length) {
        gw.push((dir === 'up' ? 'UP' : 'DOWN') + ': only ' + (bef.length ? '"Before"' : '"After"') + ' runs were selected, so nothing to compare in this direction.');
        groups.push({ dir: dir, before: bef, after: aft, rows: [], peaks: [], spec: null, warnings: gw, tally: null, single: true }); return;
      }
      var nfZ = Math.max.apply(null, g.map(function (it) { return it.res.m.noiseFloorZ || 0; })), nfH = Math.max.apply(null, g.map(function (it) { return it.res.m.noiseFloorH || 0; }));
      var rows = METRICS.map(function (mt) {
        var sb = stats(bef.map(function (it) { return getVal(it, mt); })), sa = stats(aft.map(function (it) { return getVal(it, mt); }));
        if (sb.mean === null || sa.mean === null) return null;
        var diff = sa.mean - sb.mean, pct = Math.abs(sb.mean) > 1e-9 ? diff / Math.abs(sb.mean) * 100 : null;
        // threshold: 5 %, or twice the standard error of the difference when both sides have 2+ runs
        var thr = 5, se = null;
        if (sb.sd !== null && sa.sd !== null && Math.abs(sb.mean) > 1e-9) { se = Math.sqrt(sb.sd * sb.sd / sb.n + sa.sd * sa.sd / sa.n); thr = Math.max(5, 2 * se / Math.abs(sb.mean) * 100); }
        var nf = mt[6] === 'Z' ? nfZ : mt[6] === 'H' ? nfH : 0, nearNoise = nf > 0 && Math.max(sb.mean, sa.mean) < nf;
        var verdict;
        if (pct === null) verdict = 'n/a';
        else if (nearNoise) verdict = 'noise';
        else if (Math.abs(pct) < thr) verdict = 'same';
        else if (mt[4] === true) verdict = pct < 0 ? 'better' : 'worse';
        else verdict = 'changed';
        return { key: mt[0], label: mt[1], unit: mt[2], dp: mt[3], lower: mt[4], before: sb, after: sa, diff: diff, pct: pct, thr: thr, verdict: verdict };
      }).filter(Boolean);
      var v = rows.filter(function (r) { return r.key === 'v95'; })[0];
      if (v && v.pct !== null && Math.abs(v.pct) > 5) gw.push((dir === 'up' ? 'UP' : 'DOWN') + ': the speed changed by ' + Math.abs(v.pct).toFixed(0) + ' % (' + v.before.mean.toFixed(2) + ' → ' + v.after.mean.toFixed(2) + ' m/s). Vibration depends on speed, so part of the change may come from the speed.');
      var cond = function (it) { return [it.meta.persons, !!it.meta.fan, it.meta.orient || 'door'].join('|'); };
      var cb = {}, ca = {}; bef.forEach(function (it) { cb[cond(it)] = 1; }); aft.forEach(function (it) { ca[cond(it)] = 1; });
      if (Object.keys(cb).join() !== Object.keys(ca).join()) gw.push((dir === 'up' ? 'UP' : 'DOWN') + ': persons in the car, car fan or phone direction differ between Before and After.');
      if (bef.length === 1 || aft.length === 1) gw.push((dir === 'up' ? 'UP' : 'DOWN') + ': one run on a side, so a change under 5 % is treated as no change. Two or three runs on each side give a firmer answer.');
      var SB = { z: avgSpec(bef, 'z'), x: avgSpec(bef, 'x'), y: avgSpec(bef, 'y') }, SA = { z: avgSpec(aft, 'z'), x: avgSpec(aft, 'x'), y: avgSpec(aft, 'y') };
      var tally = { better: 0, worse: 0, same: 0 };
      rows.forEach(function (r) { if (r.lower === true) { if (r.verdict === 'better') tally.better++; else if (r.verdict === 'worse') tally.worse++; else tally.same++; } });
      groups.push({ dir: dir, before: bef, after: aft, rows: rows, peaks: SB.z && SA.z ? peakChanges(SB, SA) : [], spec: { before: SB, after: SA }, warnings: gw, tally: tally });
    });
    return { groups: groups, warnings: warnings };
  }

  /* one-line headline per direction: the biggest real changes */
  function headline(g) {
    if (!g.tally) return '';
    var big = g.rows.filter(function (r) { return r.verdict === 'better' || r.verdict === 'worse'; }).sort(function (a, b) { return Math.abs(b.pct) - Math.abs(a.pct); }).slice(0, 2);
    var t = g.tally.better + ' better, ' + g.tally.worse + ' worse, ' + g.tally.same + ' no real change';
    if (big.length) t += ' — ' + big.map(function (r) { return r.label + ' ' + (r.pct > 0 ? '+' : '') + r.pct.toFixed(0) + ' %'; }).join('; ');
    return t;
  }

  function csv(out, extra) {
    extra = extra || {};
    var q = function (s) { s = String(s === null || s === undefined ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var L = ['# Lift Ride Test - Before / After comparison. Design & Developed by Md. Saiful Islam', '# Work done: ' + (extra.work || '-'),
      'Direction,Quantity,Unit,Before mean,Before SD,Before runs,After mean,After SD,After runs,Change,Change %,Threshold %,Verdict'];
    out.groups.forEach(function (g) {
      g.rows.forEach(function (r) {
        L.push([g.dir.toUpperCase(), r.label, r.unit, r.before.mean.toFixed(r.dp + 1), r.before.sd === null ? '' : r.before.sd.toFixed(r.dp + 1), r.before.n,
          r.after.mean.toFixed(r.dp + 1), r.after.sd === null ? '' : r.after.sd.toFixed(r.dp + 1), r.after.n, r.diff.toFixed(r.dp + 1), r.pct === null ? '' : r.pct.toFixed(1), r.thr.toFixed(1), r.verdict].map(q).join(','));
      });
    });
    L.push('', 'Direction,Axis,Frequency Hz,Before mg,After mg,Peak');
    out.groups.forEach(function (g) { g.peaks.forEach(function (p) { L.push([g.dir.toUpperCase(), p.axis, p.f.toFixed(2), p.before.toFixed(2), p.after.toFixed(2), p.kind].join(',')); }); });
    L.push('', 'Run,Side,Direction,Date,Building,Lift');
    out.groups.forEach(function (g) { g.before.concat(g.after).forEach(function (it, i) { L.push([i + 1, it.side, g.dir.toUpperCase(), it.meta.date, it.meta.building, it.meta.lift].map(q).join(',')); }); });
    return L.join('\r\n');
  }

  root.BeforeAfter = { compute: compute, autoSplit: autoSplit, headline: headline, csv: csv, METRICS: METRICS, _whenOf: whenOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.BeforeAfter;
})(typeof self !== 'undefined' ? self : this);
