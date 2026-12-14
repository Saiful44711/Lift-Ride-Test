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

  /* ============ Before / After (v2.5.0: on screen, several runs per side, UP with UP / DOWN with DOWN) ============ */
  var baItems = null, baOut = null;
  function baDirTxt(d) { return d === 'up' ? '↑ UP' : '↓ DOWN'; }
  function baRenderRuns() {
    var ul = $('baRuns'); ul.textContent = '';
    baItems.slice().sort(function (a, b) { return BeforeAfter._whenOf(a) - BeforeAfter._whenOf(b); }).forEach(function (it) {
      var li = document.createElement('li'); li.className = 'ba-run ' + it.side;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ba-side ' + it.side; b.textContent = it.side === 'before' ? 'BEFORE' : 'AFTER';
      b.setAttribute('aria-label', 'Move this run to ' + (it.side === 'before' ? 'After' : 'Before'));
      var t = document.createElement('span'); t.className = 'ba-run-t';
      t.textContent = (it.meta.date || '') + ' · ' + (it.res ? baDirTxt(it.res.m.direction) : '') + ' · ' + (it.meta.lift || '');
      li.appendChild(b); li.appendChild(t);
      li.addEventListener('click', function () { it.side = it.side === 'before' ? 'after' : 'before'; baRenderRuns(); $('baOut').textContent = ''; $('baPdf').disabled = $('baCsv').disabled = true; baOut = null; });
      ul.appendChild(li);
    });
  }
  // v2.5.3: one panel for both lists. History (this phone) and Admin (team records in the cloud) only differ in where
  // the runs come from; the panel is moved next to the list that opened it.
  var baHome = { parent: $('baPanel').parentNode, next: $('baPanel').nextSibling };
  function baStart(loadItems, host) {
    var msg = $('baMsg'), panel = $('baPanel');
    if (host) host.appendChild(panel); else baHome.parent.insertBefore(panel, baHome.next);
    panel.hidden = false; $('baOut').textContent = ''; baOut = null; $('baPdf').disabled = $('baCsv').disabled = true;
    msg.textContent = 'Loading and analysing the selected runs…'; $('baRuns').textContent = '';
    return loadItems().then(function (items) {
      items = items.filter(function (it) { return it && it.res && it.meta.kind !== 'door' && it.meta.kind !== 'static'; });
      if (items.length < 2) throw new Error('Select at least two ride runs (door tests and still measurements cannot be used).');
      baItems = items; BeforeAfter.autoSplit(items).forEach(function (s, i) { items[i].side = s; });
      baRenderRuns(); msg.textContent = 'Check the Before / After split, then tap “Show the difference”.';
      panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }).catch(function (e) { msg.textContent = '⚠ ' + (e && e.message || e); });
  }
  $('btnBA').addEventListener('click', function () {
    var ids = A.getCmpSel(); if (ids.length < 2) return;
    baStart(function () {
      return Promise.all(ids.map(function (id) { return Store.get(id); })).then(function (recs) {
        recs = recs.filter(function (r) { return r && r.meta.kind !== 'door' && r.meta.kind !== 'static'; });
        return Promise.all(recs.map(function (r) { return Analyzer.analyze(r.raw, A.analysisOpts(r.meta), { cid: 'r' + r.id }).then(function (o) { return { meta: r.meta, res: o.res, created: r.created, id: r.id }; }); }));
      });
    }, null);
  });
  window.BAStart = baStart;
  $('baClose').addEventListener('click', function () { $('baPanel').hidden = true; baItems = baOut = null; });
  function baCell(r) {
    var td = document.createElement('td'); td.className = 'num ba-v-' + r.verdict; td.setAttribute('data-l', 'Change');
    var word = { better: 'better', worse: 'worse', same: 'no real change', noise: 'near sensor noise', changed: 'changed', 'n/a': '' }[r.verdict];
    td.innerHTML = '<b>' + (r.pct === null ? '–' : (Math.abs(r.pct) < 0.5 ? '0' : (r.pct > 0 ? '+' : '') + r.pct.toFixed(0)) + ' %') + '</b><small>' + word + '</small>';
    return td;
  }
  function baMean(s, dp) { return s.mean === null ? '–' : s.mean.toFixed(dp) + (s.n > 1 ? ' ±' + s.sd.toFixed(dp) : ''); }
  $('baGo').addEventListener('click', function () {
    if (!baItems) return;
    var out = BeforeAfter.compute(baItems), box = $('baOut'); box.textContent = ''; baOut = out;
    out.warnings.forEach(function (w) { var p = document.createElement('p'); p.className = 'alert'; p.textContent = '⚠ ' + w; box.appendChild(p); });
    out.groups.forEach(function (g) {
      var sec = document.createElement('section'); sec.className = 'ba-group';
      var h = document.createElement('h3'); h.textContent = baDirTxt(g.dir) + ' — Before ' + g.before.length + ' run(s), After ' + g.after.length + ' run(s)'; sec.appendChild(h);
      if (g.tally) {
        var t = g.tally, sum = document.createElement('div'); sum.className = 'ba-tally';
        sum.innerHTML = '<span class="ba-t better"><b>' + t.better + '</b>better</span><span class="ba-t worse"><b>' + t.worse + '</b>worse</span><span class="ba-t same"><b>' + t.same + '</b>no real change</span>';
        sec.appendChild(sum);
      }
      g.warnings.forEach(function (w) { var p = document.createElement('p'); p.className = 'alert'; p.textContent = '⚠ ' + w; sec.appendChild(p); });
      if (g.rows.length) {
        var wrapT = document.createElement('div'); wrapT.className = 'table-wrap'; var tb = document.createElement('table'); tb.className = 'ba-table';
        tb.innerHTML = '<tr><th>Quantity</th><th class="num">Before</th><th class="num">After</th><th class="num">Change</th></tr>';
        g.rows.forEach(function (r) {
          var tr = document.createElement('tr');
          tr.innerHTML = '<td>' + r.label + ' <small>' + r.unit + '</small></td><td class="num" data-l="Before">' + baMean(r.before, r.dp) + '</td><td class="num" data-l="After">' + baMean(r.after, r.dp) + '</td>';
          tr.appendChild(baCell(r)); tb.appendChild(tr);
        });
        wrapT.appendChild(tb); sec.appendChild(wrapT);
      }
      if (g.peaks.length) {
        var ph = document.createElement('h4'); ph.textContent = 'Frequency peaks (which vibration went away or appeared)'; sec.appendChild(ph);
        var ul = document.createElement('ul'); ul.className = 'ba-peaks';
        g.peaks.forEach(function (p) {
          var li = document.createElement('li'); li.className = 'ba-p-' + p.kind;
          var w = { gone: 'gone', 'new': 'NEW', lower: 'lower', higher: 'higher', same: 'unchanged' }[p.kind];
          li.innerHTML = '<b>' + p.f.toFixed(1) + ' Hz ' + p.axis + '</b> ' + p.before.toFixed(1) + ' → ' + p.after.toFixed(1) + ' mg <span class="chip">' + w + '</span>';
          ul.appendChild(li);
        });
        sec.appendChild(ul);
      }
      // v2.5.4: one spectrum chart per axis (Z, X, Y)
      g._charts = []; var chWrap = document.createElement('div'); chWrap.className = 'ba-charts'; sec.appendChild(chWrap);
      if (g.spec) [['z', 'Vertical Z spectrum (steady speed)'], ['x', 'Horizontal X front-back spectrum'], ['y', 'Horizontal Y side-side spectrum']].forEach(function (q) {
        var b = g.spec.before[q[0]], a = g.spec.after[q[0]]; if (!b || !a) return;
        var cv = document.createElement('canvas'); cv.className = 'ba-chart'; cv.dataset.axis = q[0]; chWrap.appendChild(cv);
        g._charts.push({ cv: cv, b: b, a: a, cfg: { title: q[1], xlabel: 'Hz', ylabel: 'mg', ymin: 0, xmin: 0, xmax: 60, legendRow: true } });
      });
      box.appendChild(sec);
    });
    baDraw();
    $('baPdf').disabled = $('baCsv').disabled = !out.groups.some(function (g) { return g.rows.length; });
    $('baMsg').textContent = out.groups.some(function (g) { return g.rows.length; }) ? 'Green = lower (better), red = higher (worse), grey = inside the run-to-run scatter (at least 5 %).' : 'Nothing to compare: each direction needs runs on both sides.';
  });
  function baDraw() {
    if (!baOut) return;
    baOut.groups.forEach(function (g) {
      (g._charts || []).forEach(function (ch) {
        var w = ch.cv.clientWidth || (ch.cv.parentNode ? ch.cv.parentNode.clientWidth : 340), C = Charts.themeColors(), W = Math.max(240, w);
        Charts.draw(ch.cv, Object.assign({}, ch.cfg, { width: W, height: W < 360 ? 270 : W < 700 ? 310 : 400, font: W < 330 ? 11 : W < 700 ? 12 : 13, dpr: window.devicePixelRatio || 1, colors: C, series: Charts.baSeries(ch.b, ch.a, C) }));
      });
    });
  }
  window.addEventListener('resize', function () { if (!$('baPanel').hidden) baDraw(); });
  window.BAUI = { redraw: baDraw };
  $('baCsv').addEventListener('click', function () {
    if (!baOut) return; var it = baItems[0];
    A.saveFile('LiftRide_BeforeAfter_' + A.safeName(it.meta.lift) + '.csv', 'text/csv', '﻿' + BeforeAfter.csv(baOut, { work: $('baWork').value })).then(function (m) { $('baMsg').textContent = m; });
  });
  $('baPdf').addEventListener('click', function () {
    if (!baOut) return; var it = baItems[baItems.length - 1];
    var pages = Report.renderBA2(baOut, A.effLimits(), { work: $('baWork').value, limitSet: A.S.limitSet, meta: it.meta });
    pdfOut(pages, 'Before After ' + (it.meta.lift || ''), 'LiftRide_BeforeAfter_' + A.safeName(it.meta.lift) + '_' + String(it.meta.date || '').replace(/[: -]/g, '').slice(0, 12) + '.pdf').then(function (m) { $('baMsg').textContent = m; }).catch(function (e) { $('baMsg').textContent = '⚠ ' + (e && e.message || e); });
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
