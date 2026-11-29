/* door.js — v2.3.0: door test. The phone stays still on the car floor; the app finds each burst of door movement
 * from the floor vibration and from the sound, and reports start, duration, peak sound and peak vibration.
 * Same code in the browser, the worker and Node.
 * Design & Developed by Md. Saiful Islam */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LiftDoor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var G0 = 9.80665, BLOCK = 0.25;

  function median(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[b.length >> 1]; }
  function pct(a, p) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; }

  function analyze(raw, opts) {
    opts = opts || {};
    var n = raw.t.length; if (n < 50) throw new Error('Record is too short for a door test.');
    var dur = raw.t[n - 1] - raw.t[0], fs = (n - 1) / dur, W = Math.max(3, Math.round(fs * 1.0)), i, k;
    // detrended acceleration: remove the 1 s moving average (gravity, slow tilt)
    var d = [raw.ax, raw.ay, raw.az].map(function (a) {
      var pre = new Float64Array(n + 1), o = new Float64Array(n), h = W >> 1;
      for (i = 0; i < n; i++) pre[i + 1] = pre[i] + a[i];
      for (i = 0; i < n; i++) { var lo = Math.max(0, i - h), hi = Math.min(n, i + h + 1); o[i] = a[i] - (pre[hi] - pre[lo]) / (hi - lo); }
      return o;
    });
    var nb = Math.floor(dur / BLOCK), vib = new Array(nb), snd = new Array(nb), tb = new Array(nb), hasS = !!(raw.snd && raw.snd.t && raw.snd.t.length > 4);
    var si = 0, off = hasS && raw.snd.ref === 'spl' ? 0 : (Number(opts.soundOffset) || 0);   // 'spl' (DEMO) is already in dB(A)
    for (k = 0, i = 0; k < nb; k++) {
      var t0 = raw.t[0] + k * BLOCK, t1 = t0 + BLOCK, s = 0, c = 0;
      while (i < n && raw.t[i] < t1) { if (raw.t[i] >= t0) { s += d[0][i] * d[0][i] + d[1][i] * d[1][i] + d[2][i] * d[2][i]; c++; } i++; }
      vib[k] = c ? Math.sqrt(s / c) : 0; tb[k] = t0 - raw.t[0] + BLOCK / 2;
      if (hasS) { var mx = -Infinity; while (si < raw.snd.t.length && raw.snd.t[si] < t1) { if (raw.snd.t[si] >= t0 && raw.snd.l[si] > mx) mx = raw.snd.l[si]; si++; } snd[k] = isFinite(mx) ? mx + off : null; } else snd[k] = null;
    }
    // quiet reference: the still part at the start (calibration time, 0.5 – 3 s)
    var qv = [], qs = [];
    for (k = 0; k < nb; k++) if (tb[k] >= 0.5 && tb[k] <= 3.0) { qv.push(vib[k]); if (snd[k] !== null) qs.push(snd[k]); }
    var baseV = median(qv), thrV = Math.max(2.5 * pct(qv, 0.9), 0.05), baseS = qs.length ? median(qs) : null, thrS = baseS === null ? null : baseS + 6;
    var warnings = [];
    if (pct(qv, 0.9) > 0.05) warnings.push('The phone moved during the first 3 seconds, so the quiet reference is poor. Keep the phone still until the app beeps.');
    // active blocks after the calibration time
    var act = new Array(nb);
    for (k = 0; k < nb; k++) act[k] = tb[k] > 3.0 && (vib[k] > thrV || (thrS !== null && snd[k] !== null && snd[k] > thrS));
    // bursts, with gaps up to 0.75 s bridged, and anything shorter than 0.4 s dropped
    var bursts = [], cur = null, gap = 0, maxGap = Math.round(0.75 / BLOCK);
    for (k = 0; k < nb; k++) {
      if (act[k]) { if (!cur) cur = { b0: k, b1: k }; else cur.b1 = k; gap = 0; }
      else if (cur) { gap++; if (gap > maxGap) { bursts.push(cur); cur = null; gap = 0; } }
    }
    if (cur) bursts.push(cur);
    var out = [];
    bursts.forEach(function (b) {
      var start = tb[b.b0] - BLOCK / 2, end = tb[b.b1] + BLOCK / 2; if (end - start < 0.4) return;
      var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], db = null, sq = 0, sc = 0, q;
      for (q = 0; q < n; q++) { var tt = raw.t[q] - raw.t[0]; if (tt < start || tt > end) continue; for (var a = 0; a < 3; a++) { if (d[a][q] < lo[a]) lo[a] = d[a][q]; if (d[a][q] > hi[a]) hi[a] = d[a][q]; } }
      var pp = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 1000 / G0;
      for (q = b.b0; q <= b.b1; q++) if (snd[q] !== null) { if (db === null || snd[q] > db) db = snd[q]; sq += Math.pow(10, snd[q] / 10); sc++; }
      out.push({ start: start, end: end, dur: end - start, vibPP: pp, dbMax: db, dbLeq: sc ? 10 * Math.log10(sq / sc) : null });
    });
    var first = out.length ? out[0].start : null, last = out.length ? out[out.length - 1].end : null;
    var res = { bursts: out, count: out.length, firstStart: first, lastEnd: last, cycle: out.length ? last - first : 0,
      longest: out.reduce(function (m, b) { return Math.max(m, b.dur); }, 0), maxDb: out.reduce(function (m, b) { return b.dbMax !== null && (m === null || b.dbMax > m) ? b.dbMax : m; }, null),
      maxVibPP: out.reduce(function (m, b) { return Math.max(m, b.vibPP); }, 0), baseDb: baseS, baseVibMg: baseV * 1000 / G0, thrVibMg: thrV * 1000 / G0, thrDb: thrS,
      duration: dur, fs: fs, hasSound: hasS, soundCalibrated: raw.snd && raw.snd.ref === 'spl' ? false : !!opts.soundCalibrated, demoSound: !!(raw.snd && raw.snd.ref === 'spl'), action: opts.action || '',
      series: { t: tb, vib: vib.map(function (v) { return v * 1000 / G0; }), snd: snd }, warnings: warnings };
    if (!out.length) res.warnings.push('No door movement was found after the first 3 seconds. Start the recording, wait for the beep, then operate the door. A very quiet door may need the sound option on.');
    else if (out.length >= 3 && (opts.action === 'open' || opts.action === 'close')) res.warnings.push(out.length + ' separate movements for one ' + opts.action + ' — the door may have stopped and restarted (reversal, safety edge or light curtain, jam). Check the door operator and the sill.');
    return res;
  }
  return { analyze: analyze };
});
