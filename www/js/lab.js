/* lab.js — v2.4.0 research tools: parameter-change log, sensor correction, repeatability, research export, still (machine-room) measurement.
 * Loaded after extras.js; uses window.AppApi. Design & Developed by Md. Saiful Islam */
(function () {
  'use strict';
  var A = window.AppApi; if (!A) return;
  var $ = function (id) { return document.getElementById(id); }, el = A.el, R = window.LiftResearch;
  function fx(v, d) { return v === null || v === undefined || !isFinite(v) ? '–' : Number(v).toFixed(d); }
  function csvq(s) { return String(s === undefined || s === null ? '' : s).replace(/[,\n\r]+/g, ' '); }
  function fsz() { return window.innerWidth < 600 ? 11 : 12; }

  /* ============ parameter changes before a run ============ */
  var expRows = $('expRows'), EXPN = 3, expIn = [];
  for (var i = 0; i < EXPN; i++) {
    var row = el('div', 'row gap wrap'), p = el('input'), f = el('input'), t = el('input');
    p.type = 'text'; p.placeholder = 'Parameter (e.g. F2-07 speed-loop Kp)'; p.className = 'grow'; p.setAttribute('aria-label', 'Parameter ' + (i + 1));
    f.type = 'text'; f.placeholder = 'was'; f.size = 6; f.setAttribute('aria-label', 'Old value'); t.type = 'text'; t.placeholder = 'now'; t.size = 6; t.setAttribute('aria-label', 'New value');
    [p, f, t].forEach(function (x) { x.style.marginTop = '0'; row.appendChild(x); }); expRows.appendChild(row); expIn.push([p, f, t]);
  }
  function getExp() {
    var ch = expIn.map(function (r) { return { p: r[0].value.trim(), from: r[1].value.trim(), to: r[2].value.trim() }; }).filter(function (c) { return c.p; }), note = $('exNote').value.trim();
    return ch.length || note ? { changes: ch, note: note } : null;
  }
  function clearExp() { expIn.forEach(function (r) { r.forEach(function (x) { x.value = ''; }); }); $('exNote').value = ''; }
  $('exClear').addEventListener('click', clearExp);
  window.LabApi = { getExp: getExp, clearExp: clearExp };

  /* ============ sensor correction ============ */
  var CS_KEY = 'liftmeter.corrSamples';
  function samples() { try { return JSON.parse(localStorage.getItem(CS_KEY) || '[]') || []; } catch (e) { return []; } }
  function putSamples(a) { try { localStorage.setItem(CS_KEY, JSON.stringify(a)); } catch (e) { /* ignore */ } }
  function clampF(v) { v = parseFloat(v); return isFinite(v) && v >= 0.2 && v <= 5 ? v : 1; }
  function fillCorr() { $('cfZ').value = fx(A.S.corr.z, 2); $('cfX').value = fx(A.S.corr.x, 2); $('cfY').value = fx(A.S.corr.y, 2); }
  function suggestion() {
    var sm = samples(); if (!sm.length) return null;
    var o = { n: sm.length };
    ['z', 'x', 'y'].forEach(function (a) { var v = sm.map(function (q) { return q.sugg[a]; }).filter(function (x) { return isFinite(x) && x > 0; }); o[a] = v.length ? v.reduce(function (p, q) { return p + q; }, 0) / v.length : null; });
    return o;
  }
  function renderSamples() {
    var sm = samples(), sg = suggestion();
    A.table('cfTbl', ['Date · lift', 'PMT/App Z', 'X', 'Y'], sm.map(function (q) { return [q.date + ' · ' + q.lift, fx(q.ratio.z, 2), fx(q.ratio.x, 2), fx(q.ratio.y, 2)]; }));
    $('cfTbl').parentNode.hidden = !sm.length;
    $('cfSuggest').textContent = !sg ? 'No samples yet.' : sg.n < 3 ? sg.n + ' sample(s). Add at least 3 comparisons (different rides, ideally different speeds) before trusting a factor.'
      : 'Suggested factors from ' + sg.n + ' samples: Z ×' + fx(sg.z, 2) + ', X ×' + fx(sg.x, 2) + ', Y ×' + fx(sg.y, 2) + '. X and Y are less reliable than Z.';
    $('cfUse').disabled = !sg || sg.n < 3;
  }
  $('cfSave').addEventListener('click', function () {
    A.S.corr = { z: clampF($('cfZ').value), x: clampF($('cfX').value), y: clampF($('cfY').value) }; A.save(); fillCorr();
    $('cfMsg').textContent = 'Saved. New analyses use these factors.'; if (A.getCurrent() && A.getCurrent().res) A.reanalyze(false);
  });
  $('cfReset').addEventListener('click', function () { A.S.corr = { z: 1, x: 1, y: 1 }; A.save(); fillCorr(); $('cfMsg').textContent = 'Back to 1.00.'; if (A.getCurrent() && A.getCurrent().res) A.reanalyze(false); });
  $('cfUse').addEventListener('click', function () {
    var sg = suggestion(); if (!sg || sg.n < 3) return;
    A.S.corr = { z: clampF(sg.z), x: clampF(sg.x), y: clampF(sg.y) }; A.save(); fillCorr(); $('cfMsg').textContent = 'Suggested factors applied.'; if (A.getCurrent() && A.getCurrent().res) A.reanalyze(false);
  });
  $('cfClear').addEventListener('click', function () { putSamples([]); renderSamples(); $('cfMsg').textContent = 'Samples deleted.'; });
  $('pmtAddCorr').addEventListener('click', function () {
    var L = window.__pmtLast; if (!L) return;
    var ratio = {}, sugg = {}, ok = false;
    L.rows.forEach(function (r) {
      var a = r.app.a95, pm = r.pmt.a95;
      if (a > 0 && pm > 0) { ratio[r.axis] = pm / a; sugg[r.axis] = (L.corr[r.axis] || 1) * pm / a; ok = true; }   // the app value already contains the factor used at that time
    });
    if (!ok) { $('pmtMsg').textContent = 'No A95 values to use.'; return; }
    var sm = samples(); sm.push({ date: L.date, lift: L.lift.trim(), ratio: ratio, sugg: sugg }); putSamples(sm); renderSamples();
    $('pmtMsg').textContent = 'Correction sample stored (' + sm.length + '). See Settings → Sensors → Sensor correction.';
  });
  fillCorr(); renderSamples();

  /* ============ repeatability ============ */
  var repLast = null;
  function updRep() { var n = A.getCmpSel().length; $('btnRep').textContent = 'Repeatability (' + n + ')'; $('btnRep').disabled = n < 2; }
  try { new MutationObserver(function () { updRep(); }).observe($('histList'), { childList: true }); } catch (e) { /* ignore */ }
  $('histList').addEventListener('change', function () { setTimeout(updRep, 0); });
  $('btnRep').addEventListener('click', function () {
    var ids = A.getCmpSel(); $('repCard').hidden = false; $('repNote').textContent = 'Working…';
    Promise.all(ids.map(function (id) { return Store.list().then(function (l) { return l.filter(function (x) { return x.id === id; })[0]; }); })).then(function (its) {
      its = its.filter(function (x) { return x && x.summary && x.summary.kind !== 'door' && x.summary.kind !== 'static' && x.summary.dir; });
      var w = $('repWarn'); w.textContent = '';
      if (its.length < 2) { $('repNote').textContent = 'Select at least two ride records.'; return; }
      var keyOf = function (x) { return (x.meta.building || '') + '|' + (x.meta.lift || '') + '|' + x.summary.dir; }, k0 = keyOf(its[0]);
      if (its.some(function (x) { return keyOf(x) !== k0; })) w.appendChild(el('div', 'alert', '⚠ The runs are not all the same lift and direction. Repeatability makes sense only for repeated runs of one lift in one direction.'));
      var KEYS = [
        { key: 'vPeak', label: 'Max speed', unit: 'm/s', dp: 3, get: function (x) { return x.summary.vPeak; } },
        { key: 'aMax', label: 'Max acceleration', unit: 'm/s²', dp: 3, get: function (x) { return x.summary.aMax; } },
        { key: 'dMax', label: 'Max deceleration', unit: 'm/s²', dp: 3, get: function (x) { return x.summary.dMax; } },
        { key: 'jMax', label: 'Max jerk', unit: 'm/s³', dp: 2, get: function (x) { return x.summary.jMax; } },
        { key: 'a95z', label: 'A95 vertical', unit: 'mg', dp: 1, get: function (x) { return x.summary.a95z; } },
        { key: 'a95x', label: 'A95 X', unit: 'mg', dp: 1, get: function (x) { return x.summary.a95x; } },
        { key: 'a95y', label: 'A95 Y', unit: 'mg', dp: 1, get: function (x) { return x.summary.a95y; } },
        { key: 'maxZ', label: 'Max vertical p-p', unit: 'mg', dp: 1, get: function (x) { return x.summary.maxZ; } }];
      var rows = R.repeatability(its, KEYS); repLast = { rows: rows, n: its.length, lift: k0 };
      A.table('repTbl', ['Quantity', 'n', 'Mean', 'SD', 'CV %', 'Min – Max', '95 % CI ±'], rows.map(function (r) {
        return r.n < 2 ? [r.label, String(r.n), '–', '–', '–', '–', '–'] : [r.label + ' (' + r.unit + ')', String(r.n), fx(r.mean, r.dp), fx(r.sd, r.dp), fx(r.cv, 1), fx(r.min, r.dp) + ' – ' + fx(r.max, r.dp), fx(r.ci, r.dp)];
      }));
      $('repNote').textContent = 'CV = SD / mean. A change between two tests is only real if it is larger than this run-to-run scatter. With 3 runs the 95 % interval is wide; 5 or more runs give a firmer value.';
    }).catch(function (e) { $('repNote').textContent = '⚠ ' + (e && e.message || e); });
  });
  $('repClose').addEventListener('click', function () { $('repCard').hidden = true; });
  $('btnRepCsv').addEventListener('click', function () {
    if (!repLast) return;
    var L = ['quantity,unit,n,mean,sd,cv_percent,min,max,ci95_half'];
    repLast.rows.forEach(function (r) { L.push([r.label, r.unit, r.n, r.mean, r.sd, r.cv, r.min, r.max, r.ci].map(function (v) { return v === undefined || v === null ? '' : typeof v === 'number' ? +v.toFixed(5) : csvq(v); }).join(',')); });
    A.saveFile('LiftRide_repeatability.csv', 'text/csv', '﻿' + L.join('\n')).then(function (m) { $('repNote').textContent = m; });
  });

  /* ============ experiment log ============ */
  var expLast = null;
  function fillExpLifts() {
    Store.list().then(function (items) {
      var seen = {}, sel = $('expLift'), keep = sel.value; sel.textContent = '';
      items.forEach(function (it) { if (!it.summary || it.summary.kind === 'door' || it.summary.kind === 'static') return; var k = (it.meta.building || '') + '|' + (it.meta.lift || ''); if (seen[k]) return; seen[k] = 1; var o = el('option', '', [it.meta.building, it.meta.lift].filter(Boolean).join(' · ') || 'Lift'); o.value = k; sel.appendChild(o); });
      if (keep && seen[keep]) sel.value = keep;
    });
  }
  $('expLogCard').addEventListener('toggle', function () { if (this.open) fillExpLifts(); });
  function buildExp() {
    return Store.list().then(function (items) {
      var k = $('expLift').value, dir = $('expDir').value;
      var its = items.filter(function (it) { return it.summary && it.summary.dir === dir && ((it.meta.building || '') + '|' + (it.meta.lift || '')) === k; });
      var T = R.experimentTable(its); expLast = T; return T;
    });
  }
  $('btnExpShow').addEventListener('click', function () {
    buildExp().then(function (T) {
      if (!T.rows.length) { $('expNote').textContent = 'No runs for this selection.'; return; }
      A.table('expTbl', ['#', 'Date', 'Change before the run', 'A95 Z', 'ΔZ', 'A95 X', 'A95 Y', 'Jerk', 'ΔJerk'], T.rows.map(function (r, i) {
        var ch = r.changes.map(function (c) { return c.p + (c.from || c.to ? ' ' + (c.from || '?') + '→' + (c.to || '?') : ''); }).join('; ') + (r.note ? (r.changes.length ? ' · ' : '') + r.note : '');
        var d = function (v, dp) { return v === null || v === undefined ? '–' : (v > 0 ? '+' : '') + v.toFixed(dp); };
        return [String(i + 1), r.date || '', ch || '–', fx(r.s.a95z, 1), r.d ? d(r.d.a95z, 1) : '–', fx(r.s.a95x, 1), fx(r.s.a95y, 1), fx(r.s.jMax, 2), r.d ? d(r.d.jMax, 2) : '–'];
      }));
      A.table('expSens', ['Parameter', 'Runs', 'Clean runs', 'ΔA95 Z', 'ΔA95 X', 'ΔA95 Y', 'ΔJerk'], T.sens.map(function (s) {
        var d = function (v, dp) { return v === null ? '–' : (v > 0 ? '+' : '') + v.toFixed(dp); };
        return [s.name, String(s.runs), String(s.clean), d(s.dZ, 1), d(s.dX, 1), d(s.dY, 1), d(s.dJ, 2)];
      }));
      $('expSens').parentNode.hidden = !T.sens.length;
      $('expNote').textContent = 'Δ = change against the run before. A “clean” run changed only that one parameter; only clean runs are averaged in the effect table. A negative ΔA95 means less vibration. Scatter between identical runs (see Repeatability) can be as large as a small effect.';
      var cv = $('expChart'); cv.hidden = false; cv.style.height = '220px';
      Charts.draw(cv, { title: 'A95 against run number (mg)', xlabel: 'Run number (oldest = 1)', ylabel: 'A95 (mg)', font: fsz(), ymin: 0,
        series: [{ x: T.rows.map(function (r, i) { return i + 1; }), y: T.rows.map(function (r) { return r.s.a95z; }), label: 'Z', pi: 0, marker: true },
          { x: T.rows.map(function (r, i) { return i + 1; }), y: T.rows.map(function (r) { return r.s.a95x; }), label: 'X', pi: 1, marker: true },
          { x: T.rows.map(function (r, i) { return i + 1; }), y: T.rows.map(function (r) { return r.s.a95y; }), label: 'Y', pi: 2, marker: true }] });
    });
  });
  $('btnExpCsv').addEventListener('click', function () {
    buildExp().then(function (T) {
      var L = ['run,date,changes,note,a95z,a95x,a95y,jerk,d_a95z,d_a95x,d_a95y,d_jerk'];
      T.rows.forEach(function (r, i) { L.push([i + 1, r.date, r.changes.map(function (c) { return c.p + ' ' + c.from + '>' + c.to; }).join(' | '), r.note, r.s.a95z, r.s.a95x, r.s.a95y, r.s.jMax, r.d ? r.d.a95z : '', r.d ? r.d.a95x : '', r.d ? r.d.a95y : '', r.d ? r.d.jMax : ''].map(function (v) { return typeof v === 'number' ? +v.toFixed(4) : csvq(v); }).join(',')); });
      return A.saveFile('LiftRide_experiment_log.csv', 'text/csv', '﻿' + L.join('\n'));
    }).then(function (m) { $('expNote').textContent = m; });
  });

  /* ============ research export: raw CSV + Python starter ============ */
  $('btnResCsv').addEventListener('click', function () {
    var c = A.getCurrent(); if (!c || !c.raw) return; var raw = c.raw, m = c.meta, L = [];
    L.push('# Lift Ride Test raw data (phone axes, m/s2 including gravity) - ' + csvq(m.building) + ',' + csvq(m.lift) + ',' + csvq(m.date) + ',orient,' + csvq(m.orient) + ',samples,' + raw.t.length);
    L.push('# phone axes: x = right edge, y = top edge, z = out of the screen. Pressure columns (pt_s,p_hPa) have their own time base and may be shorter.');
    L.push('t_s,ax,ay,az,pt_s,p_hPa');
    var n = raw.t.length, np = raw.pt ? raw.pt.length : 0;
    for (var i = 0; i < n; i++) L.push(raw.t[i].toFixed(4) + ',' + raw.ax[i].toFixed(5) + ',' + raw.ay[i].toFixed(5) + ',' + raw.az[i].toFixed(5) + (i < np ? ',' + raw.pt[i].toFixed(3) + ',' + raw.p[i].toFixed(3) : ',,'));
    $('exportMsg').textContent = 'Preparing…';
    A.saveFile(A.safeName(m.lift) + '_raw_' + m.date.replace(/[: -]/g, '').slice(0, 12) + '.csv', 'text/csv', '﻿' + L.join('\n')).then(function (x) { $('exportMsg').textContent = x; }).catch(function (e) { $('exportMsg').textContent = '⚠ ' + e.message; });
  });
  var PY = [
    '#!/usr/bin/env python3',
    '"""Lift Ride Test - starter script for the raw research CSV. Design & Developed by Md. Saiful Islam',
    'Usage:  python3 lift_research.py  LiftRide_raw_xxx.csv',
    'Needs:  numpy, scipy, matplotlib  (pip install numpy scipy matplotlib)',
    'Shows: the vertical acceleration, a spectrogram and the average spectrum. Edit and extend freely."""',
    'import sys, numpy as np',
    'import matplotlib.pyplot as plt',
    'from scipy import signal',
    '',
    'path = sys.argv[1]',
    'd = np.genfromtxt(path, delimiter=",", comments="#", skip_header=3, usecols=(0, 1, 2, 3), encoding="utf-8-sig")',
    't, ax, ay, az = d[:, 0], d[:, 1], d[:, 2], d[:, 3]',
    'fs = 1.0 / np.median(np.diff(t))',
    'print("samples:", len(t), " duration: %.1f s  sample rate: %.1f Hz" % (t[-1] - t[0], fs))',
    '',
    '# gravity removed from the phone axis that points up (the one with the largest mean)',
    'g = np.array([ax.mean(), ay.mean(), az.mean()])',
    'u = g / np.linalg.norm(g)',
    'a_up = ax * u[0] + ay * u[1] + az * u[2] - np.linalg.norm(g)      # vertical acceleration, m/s2',
    'mg = a_up / 9.80665 * 1000                                        # mg',
    '',
    'fig, axs = plt.subplots(3, 1, figsize=(10, 9))',
    'axs[0].plot(t, mg, lw=0.6); axs[0].set_ylabel("vertical (mg)"); axs[0].set_xlabel("time (s)")',
    'f, tt, S = signal.spectrogram(mg, fs, nperseg=int(2 * fs), noverlap=int(1.75 * fs), scaling="spectrum")',
    'axs[1].pcolormesh(tt, f, np.sqrt(S), shading="auto"); axs[1].set_ylim(0, min(80, fs / 2)); axs[1].set_ylabel("Hz"); axs[1].set_xlabel("time (s)")',
    'f2, P = signal.welch(mg, fs, nperseg=int(4 * fs))',
    'axs[2].semilogy(f2, np.sqrt(P)); axs[2].set_xlim(0, min(80, fs / 2)); axs[2].set_xlabel("Hz"); axs[2].set_ylabel("mg/sqrt(Hz)")',
    'plt.tight_layout(); plt.show()'].join('\n') + '\n';
  window.__LAB_PY = PY;
  $('btnPy').addEventListener('click', function () { $('exportMsg').textContent = 'Preparing…'; A.saveFile('lift_research.py', 'text/x-python', PY).then(function (x) { $('exportMsg').textContent = x; }); });

  /* ============ still (machine-room) measurement ============ */
  var stOverlay = null;
  function renderStat(c) {
    var st = c.stat, meta = c.meta; if (!st) return;
    $('statTitle').textContent = 'Still measurement · ' + ([meta.building, meta.lift].filter(Boolean).join(' · ') || 'Machine room') + (meta.demo ? ' · DEMO' : '');
    $('statMeta').textContent = [meta.date, fx(st.duration, 0) + ' s recorded', 'sample rate ' + fx(st.fs, 0) + ' Hz', meta.note].filter(Boolean).join(' · ');
    var w = $('statWarn'); w.textContent = ''; (st.warnings || []).forEach(function (t) { w.appendChild(el('div', 'alert', '⚠ ' + t)); });
    var k = $('statKpis'); k.textContent = '';
    k.appendChild(A.kpi('rms vertical', fx(st.rms.z, 2), 'mg', '1–' + fx(st.fHi, 0) + ' Hz'));
    k.appendChild(A.kpi('rms X', fx(st.rms.x, 2), 'mg', 'front-back'));
    k.appendChild(A.kpi('rms Y', fx(st.rms.y, 2), 'mg', 'side-side'));
    k.appendChild(A.kpi('rms total', fx(st.rms.total, 2), 'mg', 'three axes'));
    var pk = st.peaks && st.peaks[0]; k.appendChild(A.kpi('Strongest peak', pk ? fx(pk.f, 1) : '–', 'Hz', pk ? pk.axis.toUpperCase() + ' · ' + fx(pk.mg, 2) + ' mg' : ''));
    k.appendChild(A.kpi('Stationarity', fx(st.cv, 2), 'CV', st.cv > 0.4 ? 'level changes — not steady' : 'steady'));
    A.table('statTbl', ['Axis', 'Frequency (Hz)', 'Amplitude (mg)'], (st.peaks || []).slice(0, 10).map(function (p) { return [p.axis.toUpperCase(), fx(p.f, 2), fx(p.mg, 2)]; }));
    $('statNote').textContent = (st.note || '') + ' Compare Z, X and Y peaks with the motor speed, the line frequency and the drive switching frequency. A peak that moves when the motor speed is changed is rotating; one that does not is a resonance of the machine bed or building.';
    fillStatOverlay(c); drawStat();
  }
  function fillStatOverlay(c) {
    var sel = $('statOverlay'); sel.textContent = ''; var o0 = el('option', '', 'None'); o0.value = ''; sel.appendChild(o0); stOverlay = null;
    Store.list().then(function (items) { items.forEach(function (it) { if (!it.summary || it.summary.kind !== 'static' || it.id === c.id) return; var o = el('option', '', (it.meta.lift || '') + ' · ' + it.meta.date); o.value = it.id; sel.appendChild(o); }); });
  }
  $('statOverlay').addEventListener('change', function () {
    var id = Number(this.value); stOverlay = null; if (!id) { drawStat(); return; }
    Store.get(id).then(function (r) { return Analyzer.stat(r.raw, {}).then(function (s) { stOverlay = { s: s, label: (r.meta.lift || '') + ' ' + r.meta.date }; drawStat(); }); }).catch(function () { drawStat(); });
  });
  function drawStat() {
    var c = A.getCurrent(); if (!c || !c.stat) return; var st = c.stat, F = fsz();
    var xmax = Math.min(st.fHi || 40, 80);
    var ser = [{ x: st.nb.f, y: st.nb.z, label: 'Z', pi: 0, width: 1.4 }, { x: st.nb.f, y: st.nb.x, label: 'X', pi: 1, width: 1.2 }, { x: st.nb.f, y: st.nb.y, label: 'Y', pi: 2, width: 1.2 }];
    if (stOverlay) ser.push({ x: stOverlay.s.nb.f, y: stOverlay.s.nb.z, label: 'Z ' + stOverlay.label, color: '#7a8ca0', dash: true, width: 1.3 });
    var s1 = $('statChartS'); s1.style.height = '260px'; Charts.draw(s1, { title: 'Spectrum (mg amplitude)', xlabel: 'Frequency (Hz)', ylabel: 'mg', xmin: 0, xmax: xmax, ymin: 0, font: F, series: ser });
    var to = st.thirdOctave, s2 = $('statChartT'); s2.style.height = '220px';
    Charts.draw(s2, { title: 'One-third octave bands (mg rms)', xlabel: 'Centre frequency (Hz)', ylabel: 'mg', xlog: true, xmin: Math.max(0.8, to.fc[0] * 0.85), xmax: to.fc[to.fc.length - 1] * 1.15, ymin: 0, font: F,
      series: [{ x: to.fc, y: to.z, label: 'Z', pi: 0, marker: true }, { x: to.fc, y: to.x, label: 'X', pi: 1, marker: true }, { x: to.fc, y: to.y, label: 'Y', pi: 2, marker: true }] });
    var s3 = $('statChartB'); s3.style.height = '200px';
    Charts.draw(s3, { title: 'Vertical level in 5 s blocks (mg rms)', xlabel: 'Block (5 s each)', ylabel: 'mg', ymin: 0, font: F, series: [{ x: st.blocks.map(function (b, i) { return i + 1; }), y: st.blocks, label: 'Z', pi: 0, marker: true }] });
  }
  $('btnStatCsv').addEventListener('click', function () {
    var c = A.getCurrent(); if (!c || !c.stat) return; var st = c.stat, L = [];
    L.push('# Lift Ride Test still measurement,' + csvq(c.meta.building) + ',' + csvq(c.meta.lift) + ',' + csvq(c.meta.date) + ',fs_Hz,' + fx(st.fs, 1) + ',duration_s,' + fx(st.duration, 1));
    L.push('# rms mg: Z,' + fx(st.rms.z, 3) + ',X,' + fx(st.rms.x, 3) + ',Y,' + fx(st.rms.y, 3) + ',total,' + fx(st.rms.total, 3));
    L.push('f_Hz,z_mg,x_mg,y_mg');
    for (var i = 0; i < st.nb.f.length; i++) L.push([st.nb.f[i], st.nb.z[i], st.nb.x[i], st.nb.y[i]].map(function (v) { return +v.toFixed(5); }).join(','));
    A.saveFile('LiftRide_still_' + A.safeName(c.meta.lift) + '.csv', 'text/csv', '﻿' + L.join('\n')).then(function (m) { $('statMsg').textContent = m; });
  });
  A.onResult(function (c) { if (c && c.stat) renderStat(c); });
  window.addEventListener('resize', function () { clearTimeout(window.__rzs); window.__rzs = setTimeout(drawStat, 150); });
  window.__LabDrawStat = drawStat;
  updRep();
})();
