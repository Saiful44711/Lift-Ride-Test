/* deep.js — v2.4.0 Deep analysis card (spectrogram, position spectrum, height map, bounce, start/stop)
 * Design & Developed by Md. Saiful Islam */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var A = window.AppApi, cur = null, tab = 'spectro', axis = 'z', overlayPos = null, overlayLabel = '';
  if (!A || !$('deepCard')) return;
  var el = A.el;

  function fx(v, d) { return v === null || v === undefined || !isFinite(v) ? '–' : Number(v).toFixed(d); }
  function opts() {
    var ro = parseFloat($('dpRailOff').value);
    window.__deepRailOff = isFinite(ro) ? ro : null;
    return { axis: axis, lines: $('dpLines').checked, railOffset: isFinite(ro) ? ro : null, lift: A.liftObj(), overlay: overlayPos ? { pos: overlayPos, label: overlayLabel } : null };
  }
  function show(t) {
    tab = t;
    document.querySelectorAll('#deepTabs .seg-b').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === t); });
    document.querySelectorAll('.deep-panel').forEach(function (p) { p.hidden = p.dataset.panel !== t; });
    draw();
  }
  function draw() {
    if (!$('deepCard').open || !cur || !cur.res) return;
    var res = cur.res, rs = res.research;
    if (!rs) { $('dpSpecNote').textContent = 'No deep-analysis data for this run.'; return; }
    var cf = window.Report.deepConfigs(res, opts());
    var fs = window.innerWidth < 600 ? 11 : 12;
    if (tab === 'spectro' && cf.spectro) {
      var cv = $('dpSpec'), w = cv.parentNode.clientWidth || 600;
      cv.style.height = Math.round(Math.min(420, Math.max(260, w * 0.6))) + 'px';
      Charts.heatmap(cv, Object.assign({}, cf.spectro, { width: w, height: parseInt(cv.style.height, 10), font: fs }));
      $('dpSpecNote').textContent = 'Bright = strong vibration. Coloured lines show where a part would appear if the lift data are right (solid 1×, dashed 2×). A bright ridge that follows a line points to that part; a ridge that stays at one frequency while the speed changes points to a resonance of the car or frame.';
    }
    if (tab === 'order' && cf.order) {
      var c2 = $('dpOrder'); c2.style.height = '280px'; Charts.draw(c2, Object.assign({ font: fs }, cf.order));
      var od = rs.order, rows = [];
      ['z', 'x', 'y'].forEach(function (a) { (od.peaks[a] || []).slice(0, 4).forEach(function (p) { rows.push([a.toUpperCase(), fx(p.nu, 3), fx(p.mg, 1), fx(p.dEqMm, 0), p.match || '–']); }); });
      A.table('dpOrderTbl', ['Axis', 'cycles/m', 'mg', 'equiv. diameter (mm)', 'matches'], rows);
      $('dpOrderNote').textContent = 'A peak that stays at the same cycles/m at every speed belongs to something fixed to the shaft or to a part that rolls without slipping (equiv. diameter = 1/(π·ν)). Rail joints sit at 1 / rail length.';
    }
    if (tab === 'position' && cf.position) {
      var c3 = $('dpPos'); c3.style.height = '280px'; Charts.draw(c3, Object.assign({ font: fs }, cf.position));
      $('dpPosNote').textContent = 'Peak vibration in 0.1 m height cells. A bump at the same height in UP and DOWN runs is a fixed shaft item (rail joint, bracket, shaft door). A bump that changes with direction is more likely the car or the drive.';
    }
    if (tab === 'bounce') {
      var bn = rs.bounce;
      if (cf.bounce) { var c4 = $('dpBounce'); c4.style.height = '240px'; Charts.draw(c4, Object.assign({ font: fs }, cf.bounce)); }
      $('dpBounceTxt').textContent = bn && bn.found ? 'Bounce frequency about ' + fx(bn.fMedian, 2) + ' Hz (range ' + fx(bn.fMin, 2) + '–' + fx(bn.fMax, 2) + ' Hz)' + (bn.varies ? ', changes with height: ' + fx(bn.slope * 10, 2) + ' Hz per 10 m, as rope length changes.' : ', stays about constant with height.') : 'No clear 1–5 Hz bounce peak was found in this run.';
    }
    if (tab === 'startstop' && rs.startstop) {
      var ss = rs.startstop, ri = function (r) { return r ? fx(r.t, 2) + ' s / ' + fx(r.jerk, 2) + ' m/s³' : '–'; };
      A.table('dpSsTbl', ['', 'Start', 'Stop'], [
        ['Plateau acceleration (m/s²)', fx(ss.accel.plateau, 2), fx(ss.decel.plateau, 2)],
        ['Jerk build-up: time / jerk', ri(ss.accel.rampIn), ri(ss.decel.rampIn)],
        ['Jerk ramp-out: time / jerk', ri(ss.accel.rampOut), ri(ss.decel.rampOut)],
        ['Peak jerk (m/s³)', fx(ss.jerkStart, 2), fx(ss.jerkStop, 2)],
        ['Jolt (mg p-p) before moving / after stopping', fx(ss.joltStart, 1), fx(ss.joltStop, 1)],
        ['Rollback at start', ss.rollback.found ? fx(ss.rollback.v, 3) + ' m/s, ' + fx(ss.rollback.d * 1000, 0) + ' mm' : 'not seen', ''],
        ['Creep below 0.1 m/s', fx(ss.creep.t, 2) + ' s, ' + fx(ss.creep.d * 1000, 0) + ' mm', '']]);
      $('dpSsNote').textContent = 'Jolt before the car moves points to the brake lift or torque pre-load; jolt after stopping points to the brake drop. Rollback means the motor torque was not ready when the brake opened. Long creep means a slow landing speed.';
    }
  }
  function fillOverlay() {
    var sel = $('dpOverlay'); sel.textContent = ''; var o = el('option', '', 'None'); o.value = ''; sel.appendChild(o);
    window.Store.list().then(function (items) {
      items.forEach(function (it) {
        if (!it.summary || it.summary.kind === 'door' || it.summary.kind === 'static' || !cur || it.id === cur.id) return;
        var op = el('option', '', (it.meta.lift || '') + ' · ' + (it.summary.dir === 'up' ? 'UP' : 'DOWN') + ' · ' + it.meta.date); op.value = it.id; sel.appendChild(op);
      });
    }).catch(function () { });
  }
  $('dpOverlay').addEventListener('change', function () {
    var id = this.value; overlayPos = null; if (!id) { draw(); return; }
    window.Store.get(Number(id)).then(function (rec) {
      return A.runAnalysis(rec.raw, rec.meta, 'ov' + id);
    }).then(function (o) { overlayPos = o.res.research && o.res.research.position; overlayLabel = (o.res.m.direction === 'up' ? 'UP' : 'DOWN'); draw(); }).catch(function () { overlayPos = null; draw(); });
  });
  $('deepTabs').addEventListener('click', function (e) { var b = e.target.closest('.seg-b'); if (b) show(b.dataset.tab); });
  $('dpAx').addEventListener('click', function (e) { var b = e.target.closest('.seg-b'); if (!b) return; axis = b.dataset.ax; document.querySelectorAll('#dpAx .seg-b').forEach(function (x) { x.classList.toggle('active', x === b); }); draw(); });
  $('dpLines').addEventListener('change', draw); $('dpRailOff').addEventListener('input', draw);
  $('deepCard').addEventListener('toggle', draw);
  $('dpSpec').addEventListener('click', function (e) {
    var cv = this, lay = cv.__lay; if (!lay) return;
    var r = cv.getBoundingClientRect(), v = lay.valueAt(e.clientX - r.left, e.clientY - r.top);
    $('dpSpecRead').textContent = v ? 'Time ' + fx(v.t, 1) + ' s · ' + fx(v.f, 1) + ' Hz · ' + fx(v.v, 1) + ' mg' : 'Tap inside the picture.';
  });
  A.onResult(function (c) { cur = c; overlayPos = null; if (!c || !c.res) return; fillOverlay(); $('dpOverlay').value = ''; draw(); });
  window.__deep = { draw: draw, show: show };
})();
