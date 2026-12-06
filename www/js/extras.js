/* extras.js — v2.3.0 screens: PMT comparison, Before / After report, Building report, saved lifts, drive parameter list.
 * Loaded after app.js; uses window.AppApi. Nothing here runs until the user opens or taps the matching control.
 * Design & Developed by Md. Saiful Islam */
(function () {
  'use strict';
  var A = window.AppApi; if (!A) return;
  var $ = function (id) { return document.getElementById(id); }, el = A.el, MG = 1000 / 9.80665;
  function pdfOut(canvases, title, name) { return A.saveFile(name, 'application/pdf', PDFLib.fromCanvases(canvases, { title: title })); }
  function fx(v, d) { return v === null || v === undefined || !isFinite(v) ? '–' : v.toFixed(d); }

  /* ============ PMT comparison ============ */
  var pmtP = null, pmtFor = null, pmtCharts = null, pmtState = { view: {}, cursor: {}, yScale: {} };
  function fillSel(id, cols, sel, none) {
    var s = $(id); s.textContent = '';
    if (none) { var o0 = el('option', '', '(none)'); o0.value = '-1'; s.appendChild(o0); }
    cols.forEach(function (c, k) { var o = el('option', '', c); o.value = String(k); s.appendChild(o); });
    s.value = String(sel);
  }
  $('pmtFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) return;
    if (f.size > 30 * 1024 * 1024) { $('pmtMsg').textContent = '⚠ The file is too large (over 30 MB).'; return; }
    var rd = new FileReader();
    rd.onload = function () {
      try {
        pmtP = PMT.parse(rd.result); var g = pmtP.guess, lg = !!pmtP.long;
        $('pmtSBox').hidden = !lg; $('pmtTBox').hidden = lg;
        if (lg) fillSel('pmtS', pmtP.cols, g.sp, true); else fillSel('pmtT', pmtP.cols, g.t, true);
        fillSel('pmtX', pmtP.cols, g.x, lg); fillSel('pmtY', pmtP.cols, g.y, lg); fillSel('pmtZ', pmtP.cols, g.z, lg);
        $('pmtUnit').value = pmtP.unit; $('pmtMap').hidden = false; $('pmtOff').value = '0';
        $('pmtMsg').textContent = f.name + ': ' + pmtP.nRows + ' rows, ' + pmtP.cols.length + (pmtP.long ? ' curves (subsets). The app guessed speed, X, Y, Z in this order — check which subset is which in the PMT window, and the unit, then tap Auto-align and Compare.' : ' columns. Check the columns below, then tap Auto-align and Compare.');
        $('pmtTbl').textContent = ''; $('pmtCharts').textContent = ''; $('pmtNote').textContent = '';
      } catch (e) { pmtP = null; $('pmtMap').hidden = true; $('pmtMsg').textContent = '⚠ ' + e.message; }
    };
    rd.onerror = function () { $('pmtMsg').textContent = '⚠ Could not read the file.'; };
    rd.readAsText(f);
  });
  function mapNow() { return { t: pmtP && pmtP.long ? -1 : +$('pmtT').value, sp: pmtP && pmtP.long ? +$('pmtS').value : -1, x: +$('pmtX').value, y: +$('pmtY').value, z: +$('pmtZ').value }; }
  function appSeries(res, kind) {
    var S = res.series, pick = kind === 'raw' ? { z: S.av, x: S.h1, y: S.h2 } : { z: S.wz, x: S.wx, y: S.wy }, o = { t: res.t };
    ['x', 'y', 'z'].forEach(function (a) { var s = pick[a], v = new Float64Array(s.length); for (var i = 0; i < s.length; i++) v[i] = s[i] * MG; o[a] = v; });
    return o;
  }
  function pmtSeries() {
    var p = PMT.series(pmtP, mapNow(), $('pmtUnit').value, +$('pmtFs').value || 100);
    if ($('pmtKind').value === 'rawW') {           // v2.4.0: PMT raw -> weighted here with the app's own Wk / Wd
      var fs = +$('pmtFs').value || 100, W = window.LiftCore, o = { t: p.t, sp: p.sp };
      ['x', 'y', 'z'].forEach(function (a) { o[a] = p[a] ? W.weightSignal(Float64Array.from(p[a]), fs, a === 'z' ? 'Wk' : 'Wd') : p[a]; });
      return o;
    }
    return p;
  }
  $('pmtAuto').addEventListener('click', function () {
    var cur = A.getCurrent(); if (!cur || !cur.res || !pmtP) { $('pmtMsg').textContent = 'Open a ride result and load a PMT file first.'; return; }
    var a = appSeries(cur.res, $('pmtKind').value === 'rawW' ? 'iso' : $('pmtKind').value), p = pmtSeries(), r;
    if (p.sp) { var sv = cur.res.series.v, av = new Float64Array(sv.length), pv = new Float64Array(p.sp.length), q; for (q = 0; q < sv.length; q++) av[q] = Math.abs(sv[q]); for (q = 0; q < pv.length; q++) pv[q] = Math.abs(p.sp[q]); r = PMT.align(cur.res.t, av, p.t, pv); }   // speed curves line up best
    else r = PMT.align(a.t, a.z, p.t, p.z);
    $('pmtOff').value = r.offset.toFixed(1);
    $('pmtMsg').textContent = 'Aligned: PMT shifted by ' + r.offset.toFixed(1) + ' s, match ' + Math.round(r.score * 100) + ' %.' + (r.score < 0.5 ? ' The match is weak — check that both files are the same ride, or set the shift by hand.' : '');
  });
  $('pmtGo').addEventListener('click', function () {
    var cur = A.getCurrent(); if (!cur || !cur.res) { $('pmtMsg').textContent = 'Open a ride result first.'; return; }
    if (!pmtP) { $('pmtMsg').textContent = 'Load a PMT file first.'; return; }
    var res = cur.res, m = res.m, a = appSeries(res, $('pmtKind').value === 'rawW' ? 'iso' : $('pmtKind').value), p = pmtSeries(), off = parseFloat($('pmtOff').value) || 0;
    var rows = PMT.compare(a, p, off, { t0: m.tB1, t1: m.tB2 }), tb = $('pmtTbl'); tb.textContent = '';
    var hr = el('tr'); ['mg', 'App', 'PMT', 'Diff.'].forEach(function (h, i) { hr.appendChild(el('th', i ? 'num' : '', h)); }); tb.appendChild(hr);
    var NAME = { x: 'X', y: 'Y', z: 'Z' };
    function line(label, av, pv, d) {
      var tr = el('tr'); tr.appendChild(el('td', '', label)); tr.appendChild(el('td', 'num', fx(av, 1))); tr.appendChild(el('td', 'num', fx(pv, 1)));
      var c = el('td', 'num', d === null ? '–' : (d > 0 ? '+' : '') + d.toFixed(0) + ' %'); if (d !== null && Math.abs(d) > 15) c.className = 'num diff-bad'; tr.appendChild(c); tb.appendChild(tr);
    }
    rows.forEach(function (r) { line(NAME[r.axis] + ' max p-p', r.app.max, r.pmt.max, r.dMax); line(NAME[r.axis] + ' A95', r.app.a95, r.pmt.a95, r.dA95); line(NAME[r.axis] + ' 0-pk', r.app.zp, r.pmt.zp, r.dZp); });
    var swapNote = '';   // v2.4.1: horizontal axes depend on how the phone lies; tell the user when X and Y look swapped against the PMT
    try {
      var sw = PMT.compare({ t: a.t, x: a.y, y: a.x, z: a.z }, p, off, { t0: m.tB1, t1: m.tB2 }), cost = function (rr) { return Math.abs(rr[0].app.max - rr[0].pmt.max) + Math.abs(rr[1].app.max - rr[1].pmt.max); };
      if (cost(sw) < 0.6 * cost(rows) && cost(rows) > 4) swapNote = ' X and Y look SWAPPED: the app X fits the PMT Y better (and the app Y fits the PMT X). The phone x edge points the other way than the PMT X. Read X and Y crosswise, or turn the phone by 90 degrees.';
    } catch (e) { }
    var big = rows.filter(function (r) { return r.dMax !== null && Math.abs(r.dMax) > 25; });
    $('pmtNote').textContent = 'Window: boundary 1 to boundary 2 (' + m.tB1.toFixed(1) + '–' + m.tB2.toFixed(1) + ' s). Both curves are evaluated here with the same zero-crossing method, so the difference is the sensors, not the arithmetic. Differences above 15 % are marked.' +
      swapNote + (big.length ? ' ' + big.map(function (r) { return r.axis.toUpperCase(); }).join(', ') + ' differ by more than 25 %: the usual causes are a different mounting spot, a soft mat or cover under the phone, or a different orientation (X and Y swapped). Put both devices side by side, fixed, same direction.' : '');
    // charts
    var tp = new Float64Array(p.t.length); for (var i = 0; i < tp.length; i++) tp[i] = p.t[i] + off;
    var tEnd = res.t[res.t.length - 1], marks = [{ x: m.tB1, label: 'B1' }, { x: m.tB2, label: 'B2' }], items = [];
    [['z', 'Vertical Z (mg)'], ['x', 'Horizontal X, front-back (mg)'], ['y', 'Horizontal Y, side-side (mg)']].forEach(function (q) {
      items.push({ id: 'pmt-' + q[0], group: 'time', title: q[1], cfg: { title: q[1] + ' — app against PMT', xlabel: 'Time (s)', xmin: 0, xmax: tEnd, symmetricY: true, vlines: marks,
        series: [{ x: a.t, y: a[q[0]], label: 'App', color: '#0b63c4', width: 1.4 }, { x: tp, y: p[q[0]], label: 'PMT', color: '#d9480f', width: 1.4 }] } });
    });
    window.__pmtLast = { rows: rows, kind: $('pmtKind').value, lift: (cur.meta.building || '') + ' ' + (cur.meta.lift || ''), date: cur.meta.date, corr: res.opts && res.opts.corr || { z: 1, x: 1, y: 1 } };
    if ($('pmtAddCorr')) $('pmtAddCorr').disabled = !(rows.length && ($('pmtKind').value === 'iso' || $('pmtKind').value === 'rawW'));
    pmtFor = res; pmtState = { view: {}, cursor: {}, yScale: {} };
    pmtCharts = ChartUI.mount($('pmtCharts'), items, { res: res, state: pmtState }); pmtCharts.redraw();
    $('pmtMsg').textContent = 'Compared.';
  });
  $('pmtCard').addEventListener('toggle', function () { var cur = A.getCurrent(); if (pmtFor && (!cur || cur.res !== pmtFor)) { $('pmtTbl').textContent = ''; $('pmtCharts').textContent = ''; $('pmtNote').textContent = ''; pmtCharts = null; pmtFor = null; } });
  window.PmtUI = { redraw: function () { if (pmtCharts) pmtCharts.redraw(); } };

  /* ============ Before / After report ============ */
  $('btnBA').addEventListener('click', function () {
    var ids = A.getCmpSel(); if (ids.length !== 2) return;
    var msg = $('histMsg'); msg.textContent = 'Preparing the Before / After report…'; $('btnBA').disabled = true;
    Promise.all(ids.map(function (id) { return Store.get(id); })).then(function (recs) {
      if (recs.some(function (r) { return !r; })) throw new Error('A selected record was not found.');
      if (recs.some(function (r) { return r.meta.kind === 'door'; })) throw new Error('Door tests cannot be used here. Select two ride records.');
      recs.sort(function (a, b) { return a.created - b.created; });          // older run = before
      return Promise.all(recs.map(function (r) { return Analyzer.analyze(r.raw, A.analysisOpts(r.meta), { cid: 'r' + r.id }).then(function (o) { return { meta: r.meta, res: o.res }; }); }));
    }).then(function (pair) {
      var pages = Report.renderBeforeAfter(pair[0], pair[1], A.effLimits(), { work: $('baWork').value, limitSet: A.S.limitSet });
      return pdfOut(pages, 'Before After ' + (pair[1].meta.lift || ''), 'LiftRide_BeforeAfter_' + A.safeName(pair[1].meta.lift) + '_' + pair[1].meta.date.replace(/[: -]/g, '').slice(0, 12) + '.pdf');
    }).then(function (m) { msg.textContent = m + ' (the older run is “Before”).'; }).catch(function (e) { msg.textContent = '⚠ ' + (e && e.message || e); }).then(function () { $('btnBA').disabled = A.getCmpSel().length !== 2; });
  });

  /* ============ Building report ============ */
  $('btnBld').addEventListener('click', function () {
    var b = $('bldSel').value; if (!b) return;
    var msg = $('histMsg'); msg.textContent = 'Preparing the building report…'; $('btnBld').disabled = true;
    Store.list().then(function (items) {
      var mine = items.filter(function (it) { return it.meta.building === b; });
      var pages = Report.renderBuilding(b, mine, { operator: A.S.operator, org: A.S.org, date: A.fmtDate(Date.now()) });
      return pdfOut(pages, 'Building report ' + b, 'LiftRide_Building_' + A.safeName(b) + '_' + A.fmtDate(Date.now()).replace(/[: -]/g, '').slice(0, 8) + '.pdf');
    }).then(function (m) { msg.textContent = m; }).catch(function (e) { msg.textContent = '⚠ ' + (e && e.message || e); }).then(function () { $('btnBld').disabled = !$('bldSel').value; });
  });

  /* ============ Saved lifts ============ */
  function renderLifts() {
    var P = Store.loadProfiles(), keys = Object.keys(P).sort(), ul = $('liftList'); ul.textContent = ''; $('liftEmpty').hidden = keys.length > 0;
    keys.forEach(function (k) {
      var q = P[k], li = el('li'), info = el('div', 'info');
      info.appendChild(el('b', '', q.building + ' · ' + q.lift));
      info.appendChild(el('span', 'muted small', [q.height ? 'height ' + q.height + ' m' : '', q.rated ? 'rated ' + q.rated + ' m/s' : '', q.data && q.data.roping ? 'roping ' + q.data.roping + ':1' : '', 'saved ' + A.fmtDate(q.saved)].filter(Boolean).join(' · ')));
      var del = el('button', 'btn small-btn danger-o', 'Delete'); del.setAttribute('aria-label', 'Delete saved lift');
      del.addEventListener('click', function () { var P2 = Store.loadProfiles(); delete P2[k]; Store.saveProfiles(P2); renderLifts(); A.refreshLiftLists(); });
      li.appendChild(info); li.appendChild(del); ul.appendChild(li);
    });
  }
  document.querySelectorAll('.tabs button').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.tab === 'settings') renderLifts(); }); });
  renderLifts();

  /* ============ Drive parameter list ============ */
  function paramStatus() { var n = Store.loadParams().length; $('paramMsg').textContent = n ? n + ' parameters are stored on this device.' : 'No parameter list stored.'; }
  function saveParamText(text) {
    var list = DriveHints.parse(text);
    if (!list.length) { $('paramMsg').textContent = '⚠ No parameter line was found. Each line needs a code and a name, e.g. F2-00, Speed loop proportional gain 1'; return; }
    if (JSON.stringify(list).length > 600000) { $('paramMsg').textContent = '⚠ The list is too large.'; return; }
    Store.saveParams(list); $('paramMsg').textContent = list.length + ' parameters saved.'; $('paramText').value = '';
  }
  $('paramSave').addEventListener('click', function () { saveParamText($('paramText').value); });
  $('paramClear').addEventListener('click', function () { Store.saveParams([]); paramStatus(); });
  $('paramFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { $('paramMsg').textContent = '⚠ The file is too large (over 2 MB).'; return; }
    var rd = new FileReader(); rd.onload = function () { saveParamText(rd.result); }; rd.onerror = function () { $('paramMsg').textContent = '⚠ Could not read the file.'; }; rd.readAsText(f);
  });
  paramStatus();
})();
