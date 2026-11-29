/* pmt.js — v2.3.0: read a PMT EVA (or any vibration) CSV export and compare it with the app's own result.
 * Pure functions, same code in the browser and in Node tests.
 * The PMT export format was not available while this was written, so reading is tolerant: any delimiter, header lines before the
 * data, decimal comma, and the columns are chosen in the screen when the guess is wrong.
 * Design & Developed by Md. Saiful Islam */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PMT = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var G0 = 9.80665;

  function splitLine(line, d) { return line.split(d).map(function (c) { return c.trim().replace(/^"|"$/g, ''); }); }
  function toNum(c, comma) { if (c === '' || c === undefined) return NaN; var v = comma ? c.replace(',', '.') : c; return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(v) ? parseFloat(v) : NaN; }

  /* parse(text) -> {cols, rows, delim, headerRow, guess:{t,x,y,z}, unit, note} */
  function parse(text) {
    text = String(text).replace(/^﻿/, '');
    var lines = text.split(/\r\n|\n|\r/).filter(function (l) { return l.trim() !== ''; });
    if (lines.length < 5) throw new Error('The file has too few lines.');
    var lf = parseLong(lines); if (lf) return lf;
    var sample = lines.slice(0, 60), delim = ',';
    function score(d) { var c = {}, best = 0; sample.forEach(function (l) { var k = l.split(d).length - 1; if (k > 0) { c[k] = (c[k] || 0) + 1; if (c[k] > best) best = c[k]; } }); return best; }
    if (score(';') >= 0.5 * sample.length) delim = ';'; else if (score('\t') >= 0.5 * sample.length) delim = '\t';
    var comma = delim === ';' || delim === '\t';      // decimal comma is only possible when the comma is not the delimiter
    var rows = [], first = -1, i, cells;
    for (i = 0; i < lines.length; i++) {
      cells = splitLine(lines[i], delim);
      var nums = cells.map(function (c) { return toNum(c, comma); }), good = nums.filter(function (v) { return !isNaN(v); }).length;
      if (cells.length >= 2 && good >= Math.max(2, Math.ceil(cells.length * 0.7))) { if (first < 0) first = i; rows.push(nums); }
      else if (first >= 0 && rows.length > 3) break;   // data block ended
      else if (first >= 0) { first = -1; rows = []; }
    }
    if (first < 0 || rows.length < 20) throw new Error('No table of numbers was found in this file.');
    var ncol = rows[0].length, names = [];
    for (i = first - 1; i >= 0; i--) { var h = splitLine(lines[i], delim); if (h.length >= ncol - 1 && h.some(function (c) { return c && isNaN(toNum(c, comma)); })) { names = h; break; } }
    var cols = []; for (i = 0; i < ncol; i++) cols.push(names[i] || ('Column ' + (i + 1)));
    rows = rows.filter(function (r) { return r.length === ncol; });
    // guesses
    var g = { t: -1, x: -1, y: -1, z: -1 };
    cols.forEach(function (c, k) {
      var l = c.toLowerCase();
      if (g.t < 0 && /(^|[^a-z])(time|zeit|sec|seconds|t)([^a-z]|$)|\(s\)|\[s\]/.test(l)) g.t = k;
      else if (g.z < 0 && (/vert|(^|[^a-z])z([^a-z]|$)/.test(l))) g.z = k;
      else if (g.x < 0 && (/front|(^|[^a-z])x([^a-z]|$)/.test(l))) g.x = k;
      else if (g.y < 0 && (/side|(^|[^a-z])y([^a-z]|$)/.test(l))) g.y = k;
    });
    var mono = true; for (i = 1; i < Math.min(rows.length, 200); i++) if (!(rows[i][0] > rows[i - 1][0])) { mono = false; break; }
    if (g.t < 0 && mono && ncol >= 4) g.t = 0;
    var rest = []; for (i = 0; i < ncol; i++) if (i !== g.t) rest.push(i);
    ['x', 'y', 'z'].forEach(function (a) { if (g[a] < 0) { var p = rest.shift(); if (p !== undefined) g[a] = p; } });
    var joined = cols.join(' ').toLowerCase(), unit = /m\/s|m s|ms2|m\/s2/.test(joined) ? 'ms2' : /\bmg\b/.test(joined) ? 'mg' : /(^|[^a-z])g([^a-z]|$)/.test(joined) ? 'g' : 'mg';
    return { cols: cols, rows: rows, delim: delim, guess: g, unit: unit, nRows: rows.length };
  }


  /* PMT EVA "Text / Data Only" export: one line per sample, tab separated: "Subset 1", sample number, time (s), value (blank = no value).
   * Each subset is one curve (speed, X, Y, Z ...). The screen lets the user say which subset is which. */
  function parseLong(lines) {
    var i, first = lines.slice(0, 5).map(function (l) { return l.split('\t'); });
    var isLong = first.every(function (c) { return c.length >= 4 && isNaN(toNum(c[0].trim(), true)) && !isNaN(toNum(c[1].trim(), true)) && !isNaN(toNum(c[2].trim(), true)); });
    if (!isLong) return null;
    var order = [], by = {};
    for (i = 0; i < lines.length; i++) {
      var c = lines[i].split('\t'); if (c.length < 4) continue;
      var nm = c[0].trim(), t = toNum(c[2].trim(), true);
      if (!by[nm]) { by[nm] = { name: nm, t: [], v: [] }; order.push(nm); }
      if (isNaN(t)) { var tl = by[nm].t, nl = tl.length; if (nl < 1) continue; t = tl[nl - 1] + (nl > 1 ? tl[nl - 1] - tl[nl - 2] : 0.004); }   // the export leaves an occasional time blank: continue the time grid
      by[nm].t.push(t); by[nm].v.push(toNum(c[3].trim(), true));   // NaN = blank
    }
    var subs = order.map(function (n) { return by[n]; });
    if (!subs.length || subs[0].t.length < 20) throw new Error('No table of numbers was found in this file.');
    subs.forEach(function (sb) {
      var lo = Infinity, hi = -Infinity, n = 0; sb.v.forEach(function (v) { if (!isNaN(v)) { n++; if (v < lo) lo = v; if (v > hi) hi = v; } });
      sb.n = n; sb.lo = lo; sb.hi = hi; sb.label = sb.name + '  (' + (n ? lo.toFixed(1) + ' … ' + hi.toFixed(1) : 'no values') + ')';
    });
    // guess, same order as the PMT window: speed, X, Y, Z. Speed is the one that never goes (much) below zero.
    var g = { t: -1, sp: -1, x: -1, y: -1, z: -1 }, rest = [];
    subs.forEach(function (sb, k) { if (g.sp < 0 && sb.lo > -0.2 && sb.hi < 12 && sb.hi > 0.2) g.sp = k; else rest.push(k); });
    ['x', 'y', 'z'].forEach(function (a) { var q = rest.shift(); if (q !== undefined) g[a] = q; });
    return { long: true, subsets: subs, cols: subs.map(function (x) { return x.label; }), guess: g, unit: 'mg', nRows: subs[0].t.length, delim: '\t' };
  }
  function fillGaps(v) {   // blanks -> straight line between the neighbours; blanks at the ends keep the nearest value
    var n = v.length, o = new Float64Array(n), i, last = -1;
    for (i = 0; i < n; i++) o[i] = v[i];
    for (i = 0; i < n; i++) {
      if (!isNaN(v[i])) { if (last >= 0 && i - last > 1) for (var q = last + 1; q < i; q++) o[q] = v[last] + (v[i] - v[last]) * (q - last) / (i - last); else if (last < 0) for (var r = 0; r < i; r++) o[r] = v[i]; last = i; }
    }
    if (last < 0) return new Float64Array(n); for (i = last + 1; i < n; i++) o[i] = v[last];
    return o;
  }
  function onGrid(sb, t0, t) {   // values of a subset on the time grid t (grid time = subset time - t0)
    var n = t.length, same = sb.t.length === n && Math.abs(sb.t[0] - t0 - t[0]) < 1e-6 && Math.abs(sb.t[n - 1] - t0 - t[n - 1]) < 1e-6, f = fillGaps(sb.v);
    if (same) return f;
    var o = new Float64Array(n), j = 0, i;
    for (i = 0; i < n; i++) { var tt = t[i] + t0; while (j < sb.t.length - 2 && sb.t[j + 1] < tt) j++; var a = sb.t[j], b = sb.t[j + 1], u = b > a ? Math.max(0, Math.min(1, (tt - a) / (b - a))) : 0; o[i] = f[j] + (f[j + 1] - f[j]) * u; }
    return o;
  }

  var UNIT_TO_MG = { mg: 1, g: 1000, ms2: 1000 / G0 };

  /* series(parsed, map{t,x,y,z}, unit, fsFallback) -> {t, x, y, z (mg), fs} */
  function series(P, map, unit, fsFallback) {
    if (P.long) {
      var kk = UNIT_TO_MG[unit] || 1, ref = ['x', 'y', 'z', 'sp'].map(function (a) { return map[a]; }).filter(function (q) { return q >= 0; })[0];
      if (ref === undefined) throw new Error('Choose at least one subset.');
      var rs = P.subsets[ref], t0 = rs.t[0], nn = rs.t.length, tt = new Float64Array(nn), res = { t: tt }, q;
      for (q = 0; q < nn; q++) tt[q] = rs.t[q] - t0;
      ['x', 'y', 'z'].forEach(function (a) { var o; if (map[a] >= 0) { o = onGrid(P.subsets[map[a]], t0, tt); for (q = 0; q < nn; q++) o[q] *= kk; } else o = new Float64Array(nn); res[a] = o; });
      res.sp = map.sp >= 0 ? onGrid(P.subsets[map.sp], t0, tt) : null;
      res.fs = nn > 1 ? (nn - 1) / tt[nn - 1] : 100;
      return res;
    }
    var n = P.rows.length, k = UNIT_TO_MG[unit] || 1, t = new Float64Array(n), out = { t: t }, i;
    if (map.t >= 0) { for (i = 0; i < n; i++) t[i] = P.rows[i][map.t]; var span = t[n - 1] - t[0]; if (span > 0 && span / n > 3) for (i = 0; i < n; i++) t[i] /= 1000; /* looks like milliseconds */ }
    else { var dt = 1 / (fsFallback || 100); for (i = 0; i < n; i++) t[i] = i * dt; }
    var t0 = t[0]; for (i = 0; i < n; i++) t[i] -= t0;
    ['x', 'y', 'z'].forEach(function (a) { var o = new Float64Array(n), c = map[a]; for (i = 0; i < n; i++) o[i] = c >= 0 ? P.rows[i][c] * k : 0; out[a] = o; });
    out.fs = n > 1 ? (n - 1) / t[n - 1] : fsFallback || 100;
    return out;
  }

  /* peak-to-peak levels by the zero-crossing method between t0 and t1 (ISO 18738 Annex A idea):
   * each half-wave pair between two zero crossings gives one level; max, A95 (95th percentile) and the largest single peak (0-pk) are returned. */
  function levels(sig, t, t0, t1) {
    var n = sig.length, i = 0; while (i < n && t[i] < t0) i++;
    var lv = [], mx = -1e30, mn = 1e30, zp = 0, prev = null, s0 = i;
    for (; i < n && t[i] <= t1; i++) {
      var v = sig[i]; if (v > mx) mx = v; if (v < mn) mn = v; if (Math.abs(v) > zp) zp = Math.abs(v);
      if (prev !== null && ((prev < 0) !== (v < 0)) && i - s0 > 1) { if (mx > -1e30) lv.push(mx - mn); mx = -1e30; mn = 1e30; s0 = i; }
      prev = v;
    }
    if (mx > -1e30 && mn < 1e30) lv.push(mx - mn);
    if (!lv.length) return { max: 0, a95: 0, zp: 0, n: 0 };
    var srt = lv.slice().sort(function (a, b) { return a - b; });
    return { max: srt[srt.length - 1], a95: srt[Math.min(srt.length - 1, Math.floor(0.95 * srt.length))], zp: zp, n: lv.length };
  }

  function envelope(sig, t, step, len) {   // rms envelope on a regular grid (step seconds)
    var T = t[t.length - 1], m = Math.floor(T / step) + 1, env = new Float64Array(m), i = 0, k;
    for (k = 0; k < m; k++) { var a = k * step - len / 2, b = k * step + len / 2, s = 0, c = 0; while (i > 0 && t[i - 1] >= a) i--; while (i < t.length && t[i] < a) i++; for (var q = i; q < t.length && t[q] <= b; q++) { s += sig[q] * sig[q]; c++; } env[k] = c ? Math.sqrt(s / c) : 0; }
    return env;
  }
  /* align(appT, appZ, pmtT, pmtZ) -> {offset (s to add to PMT time), score 0..1}.  Cross-correlates the 0.5 s rms envelopes of the two vertical signals. */
  function align(tA, zA, tB, zB, maxLag) {
    maxLag = maxLag || 40; var st = 0.1, ea = envelope(zA, tA, st, 0.5), eb = envelope(zB, tB, st, 0.5);
    function norm(e) { var m = 0, i; for (i = 0; i < e.length; i++) m += e[i]; m /= e.length; var o = new Float64Array(e.length), s = 0; for (i = 0; i < e.length; i++) { o[i] = e[i] - m; s += o[i] * o[i]; } return { v: o, s: Math.sqrt(s) || 1 }; }
    var A = norm(ea), B = norm(eb), best = -2, bl = 0, L = Math.round(maxLag / st), lag;
    for (lag = -L; lag <= L; lag++) {   // lag: PMT sample j matches app sample j + lag
      var s = 0, i, c = 0;
      for (i = Math.max(0, -lag); i < B.v.length && i + lag < A.v.length; i++) { s += B.v[i] * A.v[i + lag]; c++; }
      if (c < 20) continue; s /= (A.s * B.s) * Math.sqrt(c / Math.max(A.v.length, B.v.length)) ; if (s > best) { best = s; bl = lag; }
    }
    return { offset: bl * st, score: Math.max(0, Math.min(1, best)) };
  }

  function pctDiff(app, pmt) { return pmt > 0 ? (app - pmt) / pmt * 100 : null; }
  /* compare(app{t,x,y,z}, pmt{t,x,y,z}, offset, win{t0,t1}) -> rows */
  function compare(app, pmt, offset, win) {
    var tp = new Float64Array(pmt.t.length); for (var i = 0; i < tp.length; i++) tp[i] = pmt.t[i] + offset;
    return ['x', 'y', 'z'].map(function (a) {
      var A = levels(app[a], app.t, win.t0, win.t1), P = levels(pmt[a], tp, win.t0, win.t1);
      return { axis: a, app: A, pmt: P, dMax: pctDiff(A.max, P.max), dA95: pctDiff(A.a95, P.a95), dZp: pctDiff(A.zp, P.zp) };
    });
  }
  return { parse: parse, series: series, levels: levels, align: align, compare: compare, UNIT_TO_MG: UNIT_TO_MG };
});
