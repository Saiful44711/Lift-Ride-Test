/* app.js — Lift Ride Test: main controller
 * Design & Developed by Md. Saiful Islam */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var Core = window.LiftCore;
  var APP_VERSION = '2.5.4';
  var params = new URLSearchParams(location.search);

  /* ---------------- settings ---------------- */
  var S = {
    theme: 'system', source: 'auto', demoSpeed: 1, lpDyn: 10, tau: 2, useBaro: true,
    rollerDia: '', sheaveDia: '', operator: '', org: '', instr: '', lastCheck: null,
    limits: Object.assign({}, Core.DEFAULT_LIMITS),          // v2.1 (kept only for migration)
    limitSet: 'reference', limitsManual: null,
    lift: { roping: '1', gear: '', poles: '', rail: '', bracket: '' },
    recSound: true, soundOffset: 110, soundCal: false,
    chartMode: 'raw', chartLayout: 'grid', chartLimits: true, corr: { z: 1, x: 1, y: 1 },
    form: { building: '', lift: '', from: '', to: '', height: '', rated: '', note: '', persons: '1', orient: 'door', testType: 'ride', doorAction: 'open', fan: false, chime: false, placed: false }
  };
  (function load() {
    var saved = Store.loadSettings();
    if (saved) {
      Object.keys(saved).forEach(function (k) { if (k === 'limits' || k === 'form' || k === 'lift' || k === 'corr') Object.assign(S[k], saved[k]); else S[k] = saved[k]; });
    }
    // v2.2: manual limit set starts from the user's v2.1 values
    if (!S.limitsManual) S.limitsManual = Object.assign({}, Core.DEFAULT_LIMITS, saved && saved.limits ? saved.limits : {});
    S.limitsManual = Object.assign({}, Core.DEFAULT_LIMITS, S.limitsManual);
    if (!(S.lpDyn >= 1)) S.lpDyn = 10;
    S.chartMode = 'raw'; // v2.2.1: charts open unfiltered (as PMT EVA); the ISO filter button switches
    if (params.get('source')) S.source = params.get('source');
    if (params.get('demoSpeed')) S.demoSpeed = Number(params.get('demoSpeed')) || 1;
    if (params.get('theme')) S.theme = params.get('theme');
  })();
  function save() { Store.saveSettings(S); }
  function effLimits() { return S.limitSet === 'manual' ? Object.assign({}, Core.DEFAULT_LIMITS, S.limitsManual) : Object.assign({}, Core.DEFAULT_LIMITS); }
  function liftObj() { var L = S.lift; return { roping: L.roping, sheaveMm: S.sheaveDia, gear: L.gear, poles: L.poles, rollerMm: S.rollerDia, railLen: L.rail, bracketM: L.bracket }; }

  /* ---------------- analysis service (v2.3.0: worker + cache) ---------------- */
  var cidSeq = 0, anaSeq = 0;
  function runAnalysis(raw, meta, cid) { return Analyzer.analyze(raw, analysisOpts(meta), { cid: cid, lift: liftObj(), limits: effLimits() }); }
  function setBusy(on) { var b = $('resBody'); if (b) b.classList.toggle('busy', !!on); var c = $('anaBusy'); if (c) c.hidden = !on; }

  /* ---------------- helpers ---------------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(d) { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function safeName(s) { return String(s || 'lift').replace(/[^A-Za-z0-9_\-]+/g, '_').replace(/^_+|_+$/g, '') || 'lift'; }
  function numOrNull(v) { var n = parseFloat(v); return isFinite(n) && n > 0 ? n : null; }
  // ISO 18738 6.5: do not quote more digits than the uncertainty justifies -> fewer decimals on a noisy phone
  function mgDp(res) { return res && res.m.noiseFloorZ >= 3 ? 0 : 1; }
  function td(text, cls) { return el('td', cls || '', text); }

  /* ---------------- theme and tabs ---------------- */
  function applyTheme() {
    var r = document.documentElement;
    if (S.theme === 'light' || S.theme === 'dark') r.setAttribute('data-theme', S.theme); else r.removeAttribute('data-theme');
    $('sTheme').value = S.theme;
    setTimeout(drawAllCharts, 30);
  }
  $('themeBtn').addEventListener('click', function () {
    S.theme = S.theme === 'system' ? 'light' : S.theme === 'light' ? 'dark' : 'system'; save(); applyTheme();
  });
  if (window.matchMedia) { try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { setTimeout(drawAllCharts, 30); }); } catch (e) { /* ignore */ } }

  var activeTab = 'measure';
  function showTab(name) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-' + name); });
    document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === name); b.setAttribute('aria-selected', b.dataset.tab === name); });
    $('main').scrollTop = 0;
    if (name === 'results') drawAllCharts();
    if (name === 'history') renderHistory();
    if (name === 'admin') { refreshAdmin(); refreshUsers(); }
    activeTab = name;
    if (name === 'measure') drawLive();
  }
  document.querySelectorAll('.tabs button').forEach(function (b) { b.addEventListener('click', function () { showTab(b.dataset.tab); }); });
  /* v2.4.2: Settings sub-menu — one group of cards at a time */
  function showSettingsGroup(g) {
    document.querySelectorAll('#screen-settings [data-sgroup]').forEach(function (b) { var on = b.dataset.sgroup === g; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
    document.querySelectorAll('#screen-settings [data-group]').forEach(function (c) { c.hidden = c.dataset.group !== g; });
    try { localStorage.setItem('liftmeter.setGroup', g); } catch (e) { }
  }
  document.querySelectorAll('#screen-settings [data-sgroup]').forEach(function (b) { b.addEventListener('click', function () { showSettingsGroup(b.dataset.sgroup); $('main').scrollTop = 0; if (b.dataset.sgroup === 'users' && window.__refreshUsers) window.__refreshUsers(); }); });
  (function () { var g = 'general'; try { g = localStorage.getItem('liftmeter.setGroup') || g; } catch (e) { } if (!document.querySelector('#screen-settings [data-sgroup="' + g + '"]')) g = 'general'; showSettingsGroup(g); })();
  window.__showSettingsGroup = showSettingsGroup;

  /* ---------------- sensor status ---------------- */
  var sensorInfo = null;
  function chip(text, cls) { return el('span', 'chip' + (cls ? ' ' + cls : ''), text); }
  function refreshSensors() {
    return Sensors.detect(S.source).then(function (info) {
      sensorInfo = info;
      var box = $('sensorChips'); box.textContent = '';
      var mode = info.mode === 'native' ? 'Native sensors' : info.mode === 'web' ? 'Browser sensors' : 'DEMO';
      $('modeChip').textContent = mode; $('modeChip').className = 'chip ' + (info.mode === 'demo' ? 'warn' : 'ok');
      box.appendChild(chip((info.accel ? '✓ ' : '✗ ') + 'Accelerometer', info.accel ? 'ok' : 'bad'));
      box.appendChild(chip((info.baro ? '✓ ' : '– ') + 'Barometer ' + (info.baro ? '' : '(not needed)'), info.baro ? 'ok' : ''));
      var note = '';
      if (info.error) note = info.error;
      else if (info.mode === 'demo') note = 'DEMO mode: the app shows fictional lift data. This is not a real measurement.' + (info.fallback ? ' (No sensor was found on this device.)' : '');
      else if (info.mode === 'web') note = 'Browser sensors run at about 60 Hz and have no barometer. Use the APK for best results.';
      else if (!info.baro) note = 'This phone has no barometer. That is fine: speed and height are calculated from the accelerometer as ISO 18738 describes. Entering the known travel height improves accuracy.';
      else note = 'Barometer found: height will use pressure and acceleration together (fusion).';
      $('sensorNote').textContent = note;
      $('lvBaroBox').hidden = !info.baro;
      return info;
    });
  }

  /* ---------------- recording ---------------- */
  var rec = null, uiTimer = null, current = null, checking = false;
  var CAL_END = 3.2;

  var FORM_TEXT = { fBuilding: 'building', fLift: 'lift', fFrom: 'from', fTo: 'to', fHeight: 'height', fRated: 'rated', fNote: 'note', fPersons: 'persons', fOrient: 'orient', fTestType: 'testType', fDoorAction: 'doorAction' };
  var FORM_CHECK = { fFan: 'fan', fChime: 'chime', fPlaced: 'placed' };
  function readForm() {
    Object.keys(FORM_TEXT).forEach(function (id) { S.form[FORM_TEXT[id]] = $(id).value.trim(); });
    Object.keys(FORM_CHECK).forEach(function (id) { S.form[FORM_CHECK[id]] = $(id).checked; });
  }
  function fillForm() {
    Object.keys(FORM_TEXT).forEach(function (id) { $(id).value = S.form[FORM_TEXT[id]]; });
    Object.keys(FORM_CHECK).forEach(function (id) { $(id).checked = !!S.form[FORM_CHECK[id]]; });
  }
  Object.keys(FORM_TEXT).concat(Object.keys(FORM_CHECK)).forEach(function (id) { $(id).addEventListener('change', function () { readForm(); save(); }); });

  function setRecUI(state, msg) {
    var chipEl = $('recState');
    var map = { idle: ['Ready', ''], calib: ['Calibrating — stay still', 'warn'], run: ['Recording — run the lift', 'ok'], busy: ['Analysing…', 'warn'] };
    chipEl.textContent = map[state][0]; chipEl.className = 'chip ' + map[state][1];
    $('btnStart').disabled = state !== 'idle' || checking; $('btnStop').disabled = state === 'idle' || state === 'busy';
    $('calibBar').hidden = state !== 'calib';
    if (msg !== undefined) $('recMsg').textContent = msg;
  }

  function beep() {
    try { if (navigator.vibrate) navigator.vibrate(200); } catch (e) { /* ignore */ }
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      var c = new AC(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(c.destination); o.start();
      setTimeout(function () { o.stop(); c.close(); }, 180);
    } catch (e) { /* ignore */ }
  }

  function startRec() {
    if (rec || checking) return;
    readForm(); save();
    if (!sensorInfo || !sensorInfo.accel) { setRecUI('idle', sensorInfo && sensorInfo.error ? sensorInfo.error : 'No accelerometer found.'); return; }
    rec = { buf: { t: [], ax: [], ay: [], az: [], pt: [], p: [] }, calibDone: false, u: null, gm: 0, pref: null, avs: 0, hs: 0, ps: null, hb: 0,
      liveT: [], liveA: [], lastT: 0, prevAvs: 0, prevT: 0, jv: 0, cnt: 0, lastRate: 0, rateAt: performance.now(), ctrl: null, info: sensorInfo, stopping: false,
      snd: { t: [], l: [], ref: 'dbfs' }, sndQ: [], mic: null, zeroPerf: null, sndLast: null, sndNote: '', calTry: 0, ev: [0, 0, 0], tiltBad: 0, moved: false, calMoved: false };
    $('recWarn').hidden = true;
    $('lvS').textContent = '–';
    if (S.recSound && sensorInfo.mode !== 'demo') {
      if (window.Mic && Mic.supported()) {
        var rr = rec;
        Mic.start(function (x) { if (rec !== rr || rr.stopping) return; rr.sndQ.push(x); rr.sndLast = x.l + (Number(S.soundOffset) || 0); }).then(function (c) { if (rec === rr && !rr.stopping) rr.mic = c; else c.stop(); })
          .catch(function (e) { rr.sndNote = 'Sound not recorded: ' + (e && e.message || e); });
      } else rec.sndNote = 'Sound not recorded: no microphone access on this device.';
    }
    setRecUI('calib', 'Keep the phone still… (about 3 seconds)');
    ['lvA', 'lvJ', 'lvH', 'lvT', 'lvR'].forEach(function (i) { $(i).textContent = '0'; }); $('lvB').textContent = '–';
    var seed = params.get('seed') ? Number(params.get('seed')) : undefined;
    Sensors.start(sensorInfo, { speed: S.demoSpeed, seed: seed }, onBatch, function () { stopRec(true); }).then(function (c) {
      if (rec) rec.ctrl = c; else c.stop();
    }).catch(function (err) {
      rec = null; clearInterval(uiTimer); setRecUI('idle', 'Could not start the sensor: ' + (err && err.message || err));
    });
    clearInterval(uiTimer); uiTimer = setInterval(uiTick, 100);
  }

  function onBatch(b) {
    var r = rec; if (!r || r.stopping) return;
    var B = r.buf, k;
    if (r.zeroPerf === null && b.t.length) r.zeroPerf = performance.now() - b.t[b.t.length - 1] * 1000;
    if (b.st && b.st.length) { r.snd.ref = b.sref || 'spl'; for (k = 0; k < b.st.length; k++) { r.snd.t.push(b.st[k]); r.snd.l.push(b.sl[k]); } r.sndLast = b.sl[b.sl.length - 1]; }
    if (r.sndQ.length && r.zeroPerf !== null) { r.sndQ.forEach(function (x) { var ts = (x.perf - r.zeroPerf) / 1000; if (ts >= 0) { r.snd.t.push(ts); r.snd.l.push(x.l); } }); r.sndQ = []; }
    for (k = 0; k < b.t.length; k++) { B.t.push(b.t[k]); B.ax.push(b.ax[k]); B.ay.push(b.ay[k]); B.az.push(b.az[k]); }
    for (k = 0; k < b.pt.length; k++) { B.pt.push(b.pt[k]); B.p.push(b.p[k]); }
    r.cnt += b.t.length;
    if (!r.calibDone && B.t.length && B.t[B.t.length - 1] >= CAL_END + r.calTry) {
      var sx = 0, sy = 0, sz = 0, n = 0, i, w0 = 0.5 + r.calTry, w1 = 3.0 + r.calTry;
      for (i = 0; i < B.t.length; i++) if (B.t[i] >= w0 && B.t[i] <= w1) { sx += B.ax[i]; sy += B.ay[i]; sz += B.az[i]; n++; }
      if (n > 20) {
        sx /= n; sy /= n; sz /= n;
        // v2.3.0: was the phone still? (spread of the three axes in the window)
        var vv = 0; for (i = 0; i < B.t.length; i++) if (B.t[i] >= w0 && B.t[i] <= w1) vv += Math.pow(B.ax[i] - sx, 2) + Math.pow(B.ay[i] - sy, 2) + Math.pow(B.az[i] - sz, 2);
        var spread = Math.sqrt(vv / n);
        if (spread > 0.12 && r.calTry < 3) { r.calTry++; setRecUI('calib', 'The phone is moving — hold it still. Calibrating again…'); return; }
        if (spread > 0.12) r.calMoved = true;
        r.gm = Math.sqrt(sx * sx + sy * sy + sz * sz); r.u = [sx / r.gm, sy / r.gm, sz / r.gm]; r.ev = [sx, sy, sz];
        var ps = 0, pn = 0; for (i = 0; i < B.pt.length; i++) if (B.pt[i] >= w0 && B.pt[i] <= w1) { ps += B.p[i]; pn++; }
        r.pref = pn ? ps / pn : null; r.calibDone = true;
        var door = S.form.testType === 'door';
        setRecUI('run', door ? 'Calibration done. Operate the door now. When it has finished, wait 2 seconds and tap “Stop”.' : 'Calibration done. Run the lift now. After the doors open and the car is still, wait 1 second and tap “Stop”.'); beep();
        r.liveFrom = B.t.length;
      }
    }
    if (r.calibDone) {
      var from = r.liveFrom || 0;
      for (k = from; k < B.t.length; k++) {
        var x = B.ax[k], y = B.ay[k], z = B.az[k], d = x * r.u[0] + y * r.u[1] + z * r.u[2], av = d - r.gm;
        var hm = Math.sqrt(Math.max(0, x * x + y * y + z * z - d * d));
        r.avs += 0.15 * (av - r.avs); r.hs += 0.15 * (hm - r.hs);
        r.ev[0] += 0.02 * (x - r.ev[0]); r.ev[1] += 0.02 * (y - r.ev[1]); r.ev[2] += 0.02 * (z - r.ev[2]);
        r.liveT.push(B.t[k]); r.liveA.push(r.avs); r.lastT = B.t[k];
      }
      r.liveFrom = B.t.length;
      if (r.pref) for (k = 0; k < b.p.length; k++) { r.ps = r.ps === null ? b.p[k] : r.ps + 0.2 * (b.p[k] - r.ps); r.hb = 44330 * (1 - Math.pow(r.ps / r.pref, 0.1903)); }
    }
  }

  function uiTick() {
    var r = rec; if (!r) return;
    var B = r.buf, t = B.t.length ? B.t[B.t.length - 1] : 0;
    $('lvT').textContent = t.toFixed(1);
    if (!r.calibDone) $('calibBar').firstElementChild.style.width = Math.min(100, t / CAL_END * 100) + '%';
    var now = performance.now();
    if (now - r.rateAt >= 1000) { r.lastRate = r.cnt * 1000 / (now - r.rateAt); if (rec.info.mode === 'demo') r.lastRate /= (S.demoSpeed || 1); r.cnt = 0; r.rateAt = now; $('lvR').textContent = Math.round(r.lastRate); }
    if (r.calibDone) {
      $('lvA').textContent = r.avs.toFixed(2); $('lvH').textContent = r.hs.toFixed(2);
      var dt = r.lastT - r.prevT;
      if (dt > 0.05) { var jj = (r.avs - r.prevAvs) / dt; r.jv += 0.4 * (jj - r.jv); r.prevAvs = r.avs; r.prevT = r.lastT; }
      $('lvJ').textContent = r.jv.toFixed(2);
      if (r.pref) $('lvB').textContent = r.hb.toFixed(1);
    }
    if (r.calibDone && r.u) {   // v2.3.0: has the phone been moved or tilted since calibration?
      var en = Math.sqrt(r.ev[0] * r.ev[0] + r.ev[1] * r.ev[1] + r.ev[2] * r.ev[2]) || 1, cs = (r.ev[0] * r.u[0] + r.ev[1] * r.u[1] + r.ev[2] * r.u[2]) / en;
      var ang = Math.acos(Math.max(-1, Math.min(1, cs))) * 180 / Math.PI;
      r.tiltBad = ang > 10 ? r.tiltBad + 0.1 : 0;
      if (r.tiltBad >= 1.0 && !r.moved) { r.moved = true; $('recWarn').hidden = false; $('recWarn').textContent = '⚠ The phone moved or tilted (about ' + ang.toFixed(0) + '°). Fix it in place with tape or a non-slip mat. This run may be unreliable; repeat it if the phone slid.'; }
    }
    $('lvS').textContent = r.sndLast === null ? '–' : r.sndLast.toFixed(0);
    drawLive();
  }

  function drawLive() {
    var cv = $('liveChart'); if (!cv || !cv.clientWidth) return;
    var t = [], a = [];
    if (rec && rec.liveT.length) {
      var last = rec.liveT[rec.liveT.length - 1], i0 = 0; while (i0 < rec.liveT.length && rec.liveT[i0] < last - 10) i0++;
      if (i0 > 2000) { rec.liveT = rec.liveT.slice(i0); rec.liveA = rec.liveA.slice(i0); i0 = 0; }
      t = rec.liveT.slice(i0); a = rec.liveA.slice(i0);
    }
    Charts.draw(cv, { title: 'Vertical acceleration — last 10 s (m/s²)', series: [{ x: t, y: a }], symmetricY: true, ymin: -1.5, ymax: 1.5,
      xmin: t.length ? Math.max(0, t[t.length - 1] - 10) : 0, xmax: t.length ? Math.max(10, t[t.length - 1]) : 10, legendRow: false, font: 11 });
  }

  function stopRec(auto) {
    var r = rec; if (!r || r.stopping) return;
    r.stopping = true; clearInterval(uiTimer); setRecUI('busy', 'Analysing…');
    Promise.resolve(r.ctrl ? r.ctrl.stop() : null).then(function () { return r.mic ? r.mic.stop() : null; }).then(function () {
      var raw = r.buf, meta = buildMeta(r.info), isDoor = meta.kind === 'door', isStat = meta.kind === 'static';
      if (r.sndQ.length && r.zeroPerf !== null) r.sndQ.forEach(function (x) { var ts = (x.perf - r.zeroPerf) / 1000; if (ts >= 0) { r.snd.t.push(ts); r.snd.l.push(x.l); } });
      if (r.snd.t.length > 4) raw.snd = r.snd;
      if (r.sndNote) meta.note = [meta.note, r.sndNote].filter(Boolean).join(' · ');
      if (r.moved || r.calMoved) { meta.phoneMoved = true; meta.note = [meta.note, r.moved ? 'Phone moved or tilted during the recording' : 'Phone was not still during calibration'].filter(Boolean).join(' · '); }
      rec = null; $('recWarn').hidden = true;
      var cid = 'n' + (++cidSeq);
      if (isStat) {
        return Analyzer.stat(raw, {}).then(function (st) {
          return Store.add(meta, raw, summarizeStat(st)).then(function (id) {
            current = { id: id, meta: meta, raw: raw, res: null, stat: st, cid: 'r' + id };
            setRecUI('idle', auto ? 'DEMO recording finished; analysis done.' : 'Analysis done.');
            renderResults(); showTab('results');
          });
        }).catch(function (e) { setRecUI('idle', '⚠ ' + (e && e.message || e)); drawLive(); });
      }
      if (isDoor) {
        return Analyzer.door(raw, doorOpts(meta)).then(function (door) {
          return Store.add(meta, raw, summarizeDoor(door)).then(function (id) {
            current = { id: id, meta: meta, raw: raw, res: null, door: door, cid: 'r' + id };
            setRecUI('idle', auto ? 'DEMO recording finished; analysis done.' : 'Analysis done.');
            renderResults(); showTab('results');
          });
        }).catch(function (e) { setRecUI('idle', '⚠ ' + (e && e.message || e)); drawLive(); });
      }
      return runAnalysis(raw, meta, cid).then(function (o) {
        var res = o.res, summary = summarize(res);
        return Store.add(meta, raw, summary).then(function (id) {
          if (window.LabApi) LabApi.clearExp();
          current = { id: id, meta: meta, raw: raw, res: res, src: o.src, cid: cid };
          if (!meta.demo) rememberLift(meta);
          setRecUI('idle', auto ? 'DEMO recording finished; analysis done.' : 'Analysis done.');
          renderResults(); showTab('results');
        });
      }).catch(function (e) { setRecUI('idle', '⚠ ' + (e && e.message || e)); drawLive(); });
    }).catch(function (e) { rec = null; setRecUI('idle', 'Error: ' + (e && e.message || e)); });
  }
  function doorOpts(meta) { return { soundOffset: Number(S.soundOffset) || 0, soundCalibrated: !!S.soundCal, action: meta.doorAction || '' }; }
  function summarizeStat(t) { var pk = t.peaks && t.peaks[0]; return { kind: 'static', dur: t.duration, rmsZ: t.rms.z, rmsX: t.rms.x, rmsY: t.rms.y, rmsT: t.rms.total, peakF: pk ? pk.f : null, peakMg: pk ? pk.mg : null, allOk: true, dir: '' }; }
  function summarizeDoor(d) { return { kind: 'door', count: d.count, cycle: d.cycle, longest: d.longest, maxDb: d.maxDb, maxVib: d.maxVibPP, action: d.action, allOk: d.count > 0 && !d.warnings.length, dir: '' }; }

  function buildMeta(info) {
    var demo = info.mode === 'demo', F = S.form;
    var from = F.from, to = F.to;
    return { building: F.building || (demo ? 'DEMO building' : ''), lift: F.lift || (demo ? 'DEMO lift' : 'Lift'), from: from, to: to,
      floors: [from, to].filter(Boolean).join(' → '), note: (demo ? 'DEMO (fictional data) ' : '') + F.note,
      date: fmtDate(Date.now()), knownHeight: numOrNull(F.height), rated: numOrNull(F.rated), source: info.mode, demo: demo, baroAvailable: !!info.baro,
      liftData: liftObj(),
      kind: F.testType === 'door' ? 'door' : F.testType === 'static' ? 'static' : 'ride', exp: window.LabApi ? LabApi.getExp() : null, doorAction: F.doorAction || 'open',
      persons: F.persons, orient: F.orient || 'door', fan: !!F.fan, chime: !!F.chime, placed: !!F.placed,
      operator: S.operator, org: S.org, instr: S.instr || info.accelName || (demo ? 'DEMO (simulated sensor)' : 'Phone accelerometer'),
      lastCheck: S.lastCheck ? S.lastCheck.date + (S.lastCheck.ok ? ' (passed)' : ' (warnings)') : 'not done' };
  }
  function analysisOpts(meta) {
    return { lpDyn: S.lpDyn, tau: S.tau, useBaro: S.useBaro, limits: effLimits(), limitSet: S.limitSet, knownHeight: meta.knownHeight, ratedSpeed: meta.rated, orient: meta.orient || 'door',
      rollerDiaMm: numOrNull(S.rollerDia), sheaveDiaMm: numOrNull(S.sheaveDia), soundOffset: Number(S.soundOffset) || 0, soundCalibrated: !!S.soundCal, corr: { z: Number(S.corr.z) || 1, x: Number(S.corr.x) || 1, y: Number(S.corr.y) || 1 } };
  }
  function summarize(res) {
    var m = res.m;
    return { height: m.height, vPeak: m.vPeak, v95: m.v95, aMax: m.aMax, dMax: m.dMax, jMax: m.jMax, a95z: m.a95z, a95x: m.a95x, a95y: m.a95y, maxZ: m.zC.max, maxX: m.x.max, maxY: m.y.max,
      snd: res.sound && res.sound.run ? res.sound.run.max : null, rideTime: m.rideTime, dir: m.direction, method: res.method,
      allOk: res.verdicts.every(function (v) { return v.ok; }) };
  }
  $('btnStart').addEventListener('click', startRec);
  $('btnStop').addEventListener('click', function () { stopRec(false); });

  /* ---------------- results ---------------- */
  var chartCanvases = [];
  function kpi(label, value, unit, sub) {
    var d = el('div', 'kpi'); d.appendChild(el('span', 'k', label));
    var b = el('b', '', value); d.appendChild(b); if (unit) d.appendChild(el('small', '', unit));
    if (sub) d.appendChild(el('span', 's', sub)); return d;
  }
  function table(id, head, rows) {
    var tb = $(id); tb.textContent = '';
    var hr = el('tr'); head.forEach(function (h, i) { hr.appendChild(el('th', i ? 'num' : '', h)); }); tb.appendChild(hr);
    rows.forEach(function (r) { var tr = el('tr'); r.forEach(function (c, i) { tr.appendChild(td(c, i ? 'num' : '')); }); tb.appendChild(tr); });
  }
  var resultHooks = [];
  function fireResult() { resultHooks.forEach(function (f) { try { f(current); } catch (e) { if (window.console) console.error(e); } }); }
  function renderResults() {
    if (!current) { $('resEmpty').hidden = false; $('resBody').hidden = true; $('doorBody').hidden = true; $('statBody').hidden = true; return; }
    if (current.stat) { $('resBody').hidden = true; $('resEmpty').hidden = true; $('doorBody').hidden = true; $('statBody').hidden = false; fireResult(); return; }
    if (current.door) { $('resBody').hidden = true; $('resEmpty').hidden = true; $('statBody').hidden = true; renderDoor(); return; }
    $('doorBody').hidden = true; $('statBody').hidden = true;
    var res = current.res, m = res.m, meta = current.meta, dp = mgDp(res);
    $('resEmpty').hidden = true; $('resBody').hidden = false; updateSendBtn();
    $('resTitle').textContent = ([meta.building, meta.lift].filter(Boolean).join(' · ') || 'Result') + (current.owner ? ' · by ' + current.owner : '');
    var chipM = $('resMethod'); chipM.textContent = (res.method === 'fusion' ? 'Barometer + accelerometer' : 'Accelerometer only') + (meta.demo ? ' · DEMO' : '');
    chipM.className = 'chip ' + (meta.demo ? 'warn' : 'ok');
    $('resMeta').textContent = [meta.date, meta.floors, m.direction === 'up' ? '↑ UP' : '↓ DOWN', res.fs + ' Hz analysis', meta.note].filter(Boolean).join(' · ');
    var w = $('resWarn'); w.textContent = '';
    res.warnings.forEach(function (t) { w.appendChild(el('div', 'alert', '⚠ ' + t)); });
    var k = $('kpis'); k.textContent = '';
    k.appendChild(kpi('Max speed', m.vPeak.toFixed(2), 'm/s', 'V95 ' + m.v95.toFixed(2) + (meta.rated ? ' · rated ' + meta.rated : '')));
    k.appendChild(kpi('Travel height', m.height.toFixed(2), 'm', m.dhBaro !== null ? 'baro ' + m.dhBaro.toFixed(2) + ' · accel ' + m.dhAccel.toFixed(2) : (m.scale !== 1 ? 'scaled ×' + m.scale.toFixed(3) : 'accelerometer only, ±' + Math.max(0.1, m.hUncertAccel).toFixed(1) + ' m est.')));
    k.appendChild(kpi('Ride time', m.rideTime.toFixed(1), 's', ''));
    k.appendChild(kpi('Max acceleration', m.aMax.toFixed(2), 'm/s²', 'A95 ' + m.aA95.toFixed(2)));
    k.appendChild(kpi('Max deceleration', m.dMax.toFixed(2), 'm/s²', 'A95 ' + m.dA95.toFixed(2)));
    k.appendChild(kpi('Max jerk', m.jMax.toFixed(1), 'm/s³', ''));
    k.appendChild(kpi('A95 vertical', m.zC.a95.toFixed(dp), 'mg p-p', 'noise floor ~' + m.noiseFloorZ.toFixed(1)));
    k.appendChild(kpi('A95 horizontal X / Y', m.x.a95.toFixed(dp) + ' / ' + m.y.a95.toFixed(dp), 'mg p-p', 'noise floor ~' + m.noiseFloorH.toFixed(1)));
    // ISO 18738 6.5 b)
    table('isoTbl', ['Axis / region', 'Max p-p', 'A95 p-p', '0-pk'], [
      ['X (front-back), B1–B2', m.x.max.toFixed(dp), m.x.a95.toFixed(dp), m.x.zp.toFixed(dp)],
      ['Y (side-side), B1–B2', m.y.max.toFixed(dp), m.y.a95.toFixed(dp), m.y.zp.toFixed(dp)],
      ['Z vertical, constant-accel. region', m.zC.max.toFixed(dp), m.zC.a95.toFixed(dp), m.zC.zp.toFixed(dp)],
      ['Z vertical, non-constant region', m.zN.max.toFixed(dp), '–', m.zN.zp.toFixed(dp)]
    ]);
    table('rawTbl', ['', 'X', 'Y', 'Z'], [
      ['Max Pk to Pk', m.raw.x.max.toFixed(dp), m.raw.y.max.toFixed(dp), m.raw.z.max.toFixed(dp)],
      ['A95', m.raw.x.a95.toFixed(dp), m.raw.y.a95.toFixed(dp), m.raw.z.a95.toFixed(dp)],
      ['Max 0 to Pk', m.raw.x.zp.toFixed(dp), m.raw.y.zp.toFixed(dp), m.raw.z.zp.toFixed(dp)]
    ]);
    // ISO 18738 6.5 c)
    table('perfTbl', ['Quantity', 'Maximum', 'A95 / V95', 'Average'], [
      ['Speed (m/s)', m.vPeak.toFixed(2), m.v95.toFixed(2) + (m.v95ok ? '' : ' *'), '–'],
      ['Acceleration (m/s²)', m.aMax.toFixed(3), m.aA95.toFixed(3), m.aAvg.toFixed(3)],
      ['Deceleration (m/s²)', m.dMax.toFixed(3), m.dA95.toFixed(3), m.dAvg.toFixed(3)],
      ['Jerk (m/s³)', m.jMax.toFixed(2), m.jP95.toFixed(2), '–'],
      ['Travel height (m)', m.height.toFixed(2), '–', '–'],
      ['Ride time (s)', m.rideTime.toFixed(1), '–', '–']
    ]);
    renderSound(res);
    renderVerdicts(res);
    if (current.src === undefined) current.src = window.LiftSource ? LiftSource.analyzeRun(res, liftObj(), effLimits()) : null;
    renderSource(current.src, res);
    $('rHeight').value = meta.knownHeight || '';
    renderCharts();
    if (current.owner) $('runsBox').hidden = true; else renderCoverage(meta);
    fireResult();
  }
  function renderSound(res) {
    var so = res.sound, card = $('soundCard');
    card.hidden = !so; if (!so) return;
    var f = function (r, k) { return r && isFinite(r[k]) ? r[k].toFixed(1) : '–'; };
    table('soundTbl', ['', 'Full run', 'Pre-run', 'Post-run', 'Full record'], [
      ['Max (LAF, 125 ms)', f(so.run, 'max'), f(so.pre, 'max'), f(so.post, 'max'), f(so.full, 'max')],
      ['LAeq', f(so.run, 'leq'), f(so.pre, 'leq'), f(so.post, 'leq'), f(so.full, 'leq')]
    ]);
    var c = $('soundChip'); c.textContent = so.demo ? 'DEMO' : so.calibrated ? 'Calibrated (offset ' + so.offset.toFixed(1) + ' dB)' : 'Uncalibrated — indicative';
    c.className = 'chip ' + (so.demo ? 'warn' : so.calibrated ? 'ok' : 'warn');
    $('soundNote').textContent = 'Full run = from the start to the stop of motion. Pre-run / post-run = before / after (door closing, chimes, door opening). A-weighted 125 ms blocks from the ' + (so.demo ? 'DEMO data' : 'device microphone') + '.';
  }
  function renderVerdicts(res) {
    var tb = $('verdictTbl'); tb.textContent = '';
    var head = el('tr'); ['Parameter', 'Measured', 'Limit', '% Limit', 'Status'].forEach(function (h, i) { head.appendChild(el('th', i === 0 ? '' : i === 4 ? 'ctr' : 'num', h)); }); tb.appendChild(head);
    res.verdicts.forEach(function (v) {
      var tr = el('tr'); tr.appendChild(el('td', '', v.label));
      tr.appendChild(el('td', 'num', v.value.toFixed(v.dp) + ' ' + v.unit));
      tr.appendChild(el('td', 'num', v.band ? v.lo + '–' + v.hi + ' % of ' + v.limit + ' ' + v.unit : '≤ ' + v.limit + ' ' + v.unit));
      tr.appendChild(el('td', 'num', v.db ? (v.margin >= 0 ? '+' : '') + v.margin.toFixed(1) + ' dB' : v.pct === null || v.pct === undefined ? '–' : v.pct.toFixed(1) + ' %'));
      var c = el('td', 'ctr'); c.appendChild(chip(v.ok ? '✓ PASS' : '✗ FAIL', v.ok ? 'ok' : 'bad')); tr.appendChild(c); tb.appendChild(tr);
    });
    var lc = $('limChip'); lc.textContent = S.limitSet === 'manual' ? 'Manual limits' : 'Reference limits'; lc.className = 'chip ' + (S.limitSet === 'manual' ? 'warn' : 'ok');
    $('limNote').textContent = S.limitSet === 'manual' ? 'Your own limits (Limits tab). ISO 18738 defines the method, not pass / fail values.' :
      'Reference set: speed 92–105 % of rated and acceleration 1.5 m/s² as in GB/T 10058, the other values are common screening values. ISO 18738 defines the method, not pass / fail values. Switch to Manual in More → Limits.';
  }
  var LEVEL_CHIP = { high: ['High', 'bad'], medium: ['Medium', 'warn'], low: ['Low', ''], ok: ['OK', 'ok'] };
  function renderFindings(box, F) {
    box.textContent = '';
    F.forEach(function (f) {
      var d = el('div', 'finding lv-' + f.level), h = el('div', 'row between wrap');
      h.appendChild(el('b', '', f.title)); var lc = LEVEL_CHIP[f.level] || ['', '']; h.appendChild(chip(lc[0], lc[1])); d.appendChild(h);
      var ul = el('ul', 'small'); f.evidence.forEach(function (e) { ul.appendChild(el('li', '', e)); }); d.appendChild(ul);
      if (f.check.length) d.appendChild(el('p', 'small check-list', 'Check: ' + f.check.join(' · ')));
      var dh = window.DriveHints ? DriveHints.lookup(f.key, f.title, Store.loadParams()) : null;
      if (dh) {
        if (dh.list.length) d.appendChild(el('p', 'small drive-hint', 'Drive parameters to look at (from your list): ' + dh.list.map(function (q) { return q.c + ' ' + q.n; }).join(' · ')));
        else d.appendChild(el('p', 'small muted', dh.have ? 'No parameter in your list matches this finding by name.' : 'Tip: import your drive parameter list (Settings → Lift data → Drive parameters) and the matching parameters appear here.'));
      }
      box.appendChild(d);
    });
  }
  function renderSource(src, res) {
    var card = $('srcCard'); card.hidden = !src; if (!src) return;
    renderFindings($('srcFind'), src.findings);
    var dp = mgDp(res);
    table('evTbl', ['Axis', 'Time', 'Height*', 'Speed', 'Phase', '≈ f', 'p-p (mg)'], src.events.slice(0, 10).map(function (e) {
      return [e.axis.toUpperCase(), e.t.toFixed(1) + ' s', e.posAbs.toFixed(1) + ' m', e.v.toFixed(2) + ' m/s', e.phase, e.f.toFixed(0) + ' Hz', e.mg.toFixed(dp) + (e.overLimit ? ' ✗' : '')];
    }));
    $('evTbl').parentNode.hidden = !src.events.length;
    table('pkTbl', ['Axis', 'Frequency', 'Amplitude', 'Rolling Ø at car speed', 'Possible part'], src.peaks.slice(0, 9).map(function (p) {
      return [p.axis.toUpperCase(), p.f.toFixed(2) + ' Hz', p.mg.toFixed(1) + ' mg', p.dEqMm ? Math.round(p.dEqMm) + ' mm' : '–', p.matches.length ? p.matches.map(function (c) { return c.part + (c.harmonic > 1 ? ' ×' + c.harmonic : ''); }).join(', ') : '–'];
    }));
    $('pkTbl').parentNode.hidden = !src.peaks.length;
    var nb = $('srcNotes'); nb.textContent = '';
    nb.appendChild(el('p', '', '*Height above the lowest point of this run (from the integrated travel, about ±0.5 m). Events are the largest ISO-weighted peak-to-peak cycles between boundaries 1 and 2.'));
    src.notes.forEach(function (n) { nb.appendChild(el('p', '', n)); });
  }
  /* ---- interactive charts ---- */
  var chartUI = null, chartState = { view: {}, cursor: {}, yScale: {} }, chartFor = null;
  function renderCharts() {
    if (!current) return;
    if (chartFor !== current.res) { if (!chartFor || !current.res || chartFor.t.length !== current.res.t.length) { chartState = { view: {}, cursor: {}, yScale: chartState.yScale }; S.chartMode = 'raw'; } chartFor = current.res; }
    var host = $('charts');
    host.classList.toggle('stacked', S.chartLayout === 'stack');
    var items = Report.chartConfigs(current.res, effLimits(), { mode: S.chartMode, lift: liftObj(), limits: S.chartLimits });
    if (S.chartLayout === 'stack') {
      var order = ['sound', 'vibx', 'viby', 'vibz', 'speed', 'height', 'accel', 'jerk'];
      items.sort(function (a, b) { var ia = order.indexOf(a.id), ib = order.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    }
    chartUI = ChartUI.mount(host, items, { res: current.res, state: chartState });
    chartUI.redraw();
    var isoOn = S.chartMode === 'iso', ib = $('cmIso');
    ib.classList.toggle('active', isoOn); ib.setAttribute('aria-pressed', isoOn ? 'true' : 'false');
    ib.textContent = isoOn ? 'ISO filter: ON' : 'Apply ISO filter';
    $('cLimitsWrap').hidden = !isoOn;
    $('chartModeNote').textContent = isoOn
      ? 'ISO-weighted (ISO 18738 / ISO 2631-1: Wk vertical, Wd horizontal). Red dashed lines = your limits. Teal = jerk zone. + = max peak-to-peak, o = jerk-zone max. Tap the button again for the raw signal.'
      : 'Unfiltered raw signal, as PMT EVA shows first. Tap “Apply ISO filter” to compare with the ISO scale and the limits.';
    $('clGrid').classList.toggle('active', S.chartLayout !== 'stack'); $('clStack').classList.toggle('active', S.chartLayout === 'stack');
    $('cLimits').checked = S.chartLimits !== false;
  }
  $('cmIso').addEventListener('click', function () { S.chartMode = S.chartMode === 'iso' ? 'raw' : 'iso'; renderCharts(); });
  $('clGrid').addEventListener('click', function () { S.chartLayout = 'grid'; save(); renderCharts(); });
  $('clStack').addEventListener('click', function () { S.chartLayout = 'stack'; save(); renderCharts(); });
  $('cLimits').addEventListener('change', function () { S.chartLimits = this.checked; save(); renderCharts(); });
  $('cReset').addEventListener('click', function () { if (chartUI) chartUI.reset(); });
  $('btnLimitsGo').addEventListener('click', function () { showTab('limits'); });
  $('srcLiftLink').addEventListener('click', function (e) { e.preventDefault(); showTab('measure'); $('liftData').open = true; setTimeout(function () { $('liftData').scrollIntoView({ block: 'start' }); }, 50); });
  function drawAllCharts() {
    if (window.BAUI) try { BAUI.redraw(); } catch (e) { /* ignore */ }
    if (chartUI) chartUI.redraw();
    if (cmpLast) drawCompare(cmpLast);
    if (current && current.door) drawDoorCharts();
    if (current && current.stat && window.__LabDrawStat) window.__LabDrawStat();
    if (window.__deep) window.__deep.draw();
    if (window.PmtUI) PmtUI.redraw();
    drawLive();
  }
  window.addEventListener('resize', function () { clearTimeout(window.__rz); window.__rz = setTimeout(drawAllCharts, 120); });

  // ISO 18738 6.4: at least one UP and one DOWN run
  function coverageCount(items, meta) {
    var key = function (x) { return (x.building || '').toLowerCase() + '|' + (x.lift || '').toLowerCase() + '|' + (x.demo ? 'd' : 'r'); };
    var k = key(meta), up = 0, down = 0;
    items.forEach(function (it) { if (key(it.meta) === k && it.summary) { if (it.summary.dir === 'up') up++; else if (it.summary.dir === 'down') down++; } });
    return { up: up, down: down };
  }
  function renderCoverage(meta) {
    var box = $('runsBox');
    Store.list().then(function (items) {
      var c = coverageCount(items, meta), ok = c.up > 0 && c.down > 0;
      box.hidden = false; box.className = 'alert ' + (ok ? 'info' : '');
      box.textContent = 'Saved runs for this lift: UP ' + c.up + ', DOWN ' + c.down + (ok ? ' — ISO 18738 6.4 satisfied (at least one UP and one DOWN).' : ' — ISO 18738 6.4 asks for at least one UP and one DOWN run.');
    }).catch(function () { box.hidden = true; });
  }

  function reanalyze(persist) {
    if (!current) return;
    var cur = current, id = ++anaSeq;
    if (cur.door) { Analyzer.door(cur.raw, doorOpts(cur.meta)).then(function (d) { if (id !== anaSeq || current !== cur) return; cur.door = d; renderResults(); }); return; }
    setBusy(true);
    runAnalysis(cur.raw, cur.meta, cur.cid).then(function (o) {
      if (id !== anaSeq || current !== cur) return;       // a newer request or another record replaced this one
      cur.res = o.res; cur.src = o.src; setBusy(false); renderResults();
      if (persist && cur.id !== undefined) Store.updateMeta(cur.id, cur.meta, summarize(cur.res));
    }).catch(function (e) { if (id === anaSeq) { setBusy(false); $('exportMsg').textContent = '⚠ ' + e.message; } });
  }
  $('btnRecalc').addEventListener('click', function () { if (!current) return; current.meta.knownHeight = numOrNull($('rHeight').value); reanalyze(true); });

  /* ---------------- save / share files ---------------- */
  function bytesToB64(u8) { var s = '', CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); }
  function saveFile(name, mime, data) {
    var bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    if (Sensors.isNative()) {
      var FS = Sensors.plugin('Filesystem'), SH = Sensors.plugin('Share');
      if (!FS || !SH) return Promise.reject(new Error('Filesystem/Share plugin not found'));
      return FS.writeFile({ path: name, data: bytesToB64(bytes), directory: 'CACHE', recursive: true })
        .then(function () { return FS.getUri({ path: name, directory: 'CACHE' }); })
        .then(function (u) { return SH.share({ title: name, url: u.uri, dialogTitle: 'Save / share' }); })
        .then(function () { return 'Share sheet opened: ' + name; });
    }
    var blob = new Blob([bytes], { type: mime }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return Promise.resolve('Download started: ' + name);
  }
  function baseName() { var m = current.meta; return 'LiftRide_' + safeName(m.lift) + '_' + m.date.replace(/[: ]/g, '').replace('-', '').replace('-', '').slice(0, 13); }
  $('btnCsv').addEventListener('click', function () {
    if (!current) return;
    $('exportMsg').textContent = 'Preparing CSV…';
    saveFile(baseName() + '.csv', 'text/csv', '﻿' + Core.toCSV(current.res, current.meta)).then(function (m) { $('exportMsg').textContent = m; }).catch(function (e) { $('exportMsg').textContent = '⚠ ' + e.message; });
  });
  $('btnPdf').addEventListener('click', function () {
    if (!current) return;
    $('exportMsg').textContent = 'Preparing PDF…';
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
      if (current.owner) return Backend.list({ q: current.meta.building || '' }).then(function (o) { return o.rows.map(function (r) { return { meta: { building: r.building, lift: r.lift, demo: r.demo === 'yes' }, summary: { dir: r.dir } }; }); });
      return Store.list();
    }).then(function (items) {
      var pages = Report.render(current.res, current.meta, effLimits(), coverageCount(items, current.meta), { limitSet: S.limitSet, lift: liftObj(), source: current.src });
      if ($('chkDeepPdf') && $('chkDeepPdf').checked && current.res.research && window.Report.renderDeep) pages = pages.concat(Report.renderDeep(current.res, current.meta, { railOffset: window.__deepRailOff, lift: liftObj() }));
      var bytes = PDFLib.fromCanvases(pages, { title: 'Lift Ride Quality Report ' + current.meta.lift });
      return saveFile(baseName() + '.pdf', 'application/pdf', bytes);
    }).then(function (m) { $('exportMsg').textContent = m; }).catch(function (e) { $('exportMsg').textContent = '⚠ ' + (e && e.message || e); });
  });

  /* ---------------- door test result (v2.3.0) ---------------- */
  function renderDoor() {
    var d = current.door, meta = current.meta;
    $('doorBody').hidden = false;
    $('doorTitle').textContent = 'Door test · ' + ([meta.building, meta.lift].filter(Boolean).join(' · ') || 'Lift') + (meta.demo ? ' · DEMO' : '');
    $('doorMeta').textContent = [meta.date, ({ open: 'Door opening', close: 'Door closing', both: 'Open + close' })[meta.doorAction] || '', d.duration.toFixed(0) + ' s recorded', meta.note].filter(Boolean).join(' · ');
    var w = $('doorWarn'); w.textContent = ''; d.warnings.forEach(function (t) { w.appendChild(el('div', 'alert', '⚠ ' + t)); });
    var k = $('doorKpis'); k.textContent = '';
    k.appendChild(kpi('Movements', String(d.count), '', d.count === 1 ? 'one continuous movement' : d.count ? 'bursts of door movement' : ''));
    k.appendChild(kpi('Door time', d.cycle.toFixed(1), 's', 'first start to last stop'));
    k.appendChild(kpi('Longest movement', d.longest.toFixed(1), 's', ''));
    k.appendChild(kpi('Max sound', d.maxDb === null ? '–' : d.maxDb.toFixed(1), 'dB(A)', d.hasSound ? (d.soundCalibrated ? 'calibrated' : 'uncalibrated, indicative') : 'sound not recorded'));
    k.appendChild(kpi('Max vibration', d.maxVibPP.toFixed(0), 'mg p-p', 'floor, all axes'));
    table('doorTbl', ['#', 'Start s', 'Length s', 'dB(A)', 'Vib. mg'], d.bursts.map(function (b, i) {
      return [String(i + 1), (b.start - 3).toFixed(1), b.dur.toFixed(2), b.dbMax === null ? '–' : b.dbMax.toFixed(1), b.vibPP.toFixed(0)];
    }));
    $('doorTbl').parentNode.hidden = !d.bursts.length;
    $('doorNote').textContent = 'Start = seconds after the 3 s calibration. Vib. = peak-to-peak floor vibration in mg. Method: the phone stays on the car floor. Door movement is found where the floor vibration or the sound rises clearly above the quiet level of the first 3 seconds. Gaps shorter than 0.75 s are treated as one movement; anything under 0.4 s is ignored. There is no ISO limit for door noise or timing, so compare with the door operator data sheet.';
    drawDoorCharts();
  }
  function drawDoorCharts() {
    if (!current || !current.door) return;
    var d = current.door, cv1 = $('doorChartV'), cv2 = $('doorChartS'), vl = [];
    d.bursts.forEach(function (b, i) { vl.push({ x: b.start, label: '#' + (i + 1) }); vl.push({ x: b.end, label: '' }); });
    if (cv1.clientWidth) Charts.draw(cv1, { title: 'Floor vibration, rms per 0.25 s (mg)', xlabel: 'Time (s)', series: [{ x: d.series.t, y: d.series.vib, label: 'vibration' }], vlines: vl, hlines: [{ y: d.thrVibMg, label: 'detection level' }], ymin: 0, legendRow: false, font: root12() });
    var sy = d.series.snd.map(function (v) { return v === null ? null : v; });
    cv2.hidden = !d.hasSound; $('doorSndNote').hidden = d.hasSound;
    if (d.hasSound && cv2.clientWidth) Charts.draw(cv2, { title: 'Sound level, max per 0.25 s (dB(A))', xlabel: 'Time (s)', series: [{ x: d.series.t, y: sy, label: 'sound' }], vlines: vl, hlines: d.thrDb === null ? [] : [{ y: d.thrDb, label: 'detection level' }], legendRow: false, font: root12() });
  }
  function root12() { return window.innerWidth < 520 ? 11 : 12; }
  $('btnDoorCsv').addEventListener('click', function () {
    if (!current || !current.door) return;
    var d = current.door, m = current.meta, q = function (v) { v = String(v === null || v === undefined ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = ['Door test,' + q(m.building) + ',' + q(m.lift) + ',' + q(m.date) + ',' + q(m.doorAction), 'Movements,' + d.count + ',Door time s,' + d.cycle.toFixed(2) + ',Longest s,' + d.longest.toFixed(2), '#,start_s,end_s,duration_s,max_dBA,vibration_mg_pp'];
    d.bursts.forEach(function (b, i) { lines.push([i + 1, b.start.toFixed(2), b.end.toFixed(2), b.dur.toFixed(2), b.dbMax === null ? '' : b.dbMax.toFixed(1), b.vibPP.toFixed(0)].join(',')); });
    saveFile('LiftDoor_' + safeName(m.lift) + '_' + m.date.replace(/[: -]/g, '').slice(0, 12) + '.csv', 'text/csv', '﻿' + lines.join('\r\n')).then(function (t) { $('doorMsg').textContent = t; }).catch(function (e) { $('doorMsg').textContent = '⚠ ' + e.message; });
  });
  function syncTestType() {
    var tt = $('fTestType').value, door = tt === 'door', stat = tt === 'static';
    $('doorOpts').hidden = !door; $('recTitle').textContent = door ? 'Recording — door test' : stat ? 'Recording — still measurement' : 'Recording';
    $('btnStop').textContent = door ? 'Stop & analyse door' : stat ? 'Stop & analyse still' : 'Stop & analyse';
  }
  $('fTestType').addEventListener('change', syncTestType);

  /* ---------------- saved lifts (v2.3.0): Building + Lift ID -> lift data ---------------- */
  var profApplied = '';
  function profKey(b, l) { b = (b || '').trim().toLowerCase(); l = (l || '').trim().toLowerCase(); return b && l ? b + '|' + l : ''; }
  function rememberLift(meta) {
    var k = profKey(meta.building, meta.lift); if (!k) return;
    var P = Store.loadProfiles();
    P[k] = { building: meta.building, lift: meta.lift, height: meta.knownHeight || '', rated: meta.rated || '', persons: meta.persons || '1', orient: meta.orient || 'door',
      data: { roping: S.lift.roping, gear: S.lift.gear, poles: S.lift.poles, rail: S.lift.rail, bracket: S.lift.bracket }, roller: S.rollerDia || '', sheave: S.sheaveDia || '', saved: Date.now() };
    Store.saveProfiles(P); profApplied = k; refreshLiftLists();
  }
  function applyProfile() {
    var k = profKey($('fBuilding').value, $('fLift').value), P = k ? Store.loadProfiles()[k] : null, note = $('profNote');
    refreshLiftLists();
    if (!P) { note.hidden = true; profApplied = ''; return; }
    if (profApplied === k) return; profApplied = k;
    readForm();
    S.form.height = P.height ? String(P.height) : ''; S.form.rated = P.rated ? String(P.rated) : ''; S.form.persons = P.persons || '1'; S.form.orient = P.orient || 'door';
    S.lift = Object.assign({}, S.lift, P.data || {}); S.rollerDia = P.roller || ''; S.sheaveDia = P.sheave || '';
    save(); fillForm(); fillSettings();
    note.hidden = false; note.textContent = 'Loaded the saved data of this lift (height, rated speed, lift data, diameters). Change anything and it is saved again after the next run.';
  }
  function refreshLiftLists() {
    var P = Store.loadProfiles(), b = {}, l = {}, cb = ($('fBuilding').value || '').trim().toLowerCase();
    Object.keys(P).forEach(function (k) { b[P[k].building] = 1; if (!cb || P[k].building.toLowerCase() === cb) l[P[k].lift] = 1; });
    function fill(id, o) { var dl = $(id); dl.textContent = ''; Object.keys(o).sort().forEach(function (v) { var op = document.createElement('option'); op.value = v; dl.appendChild(op); }); }
    fill('dlBuild', b); fill('dlLift', l);
  }
  $('fBuilding').addEventListener('change', applyProfile); $('fLift').addEventListener('change', applyProfile);
  $('fBuilding').addEventListener('input', refreshLiftLists);

  /* ---------------- history ---------------- */
  var clearArmed = false;
  function renderHistory() {
    updateSyncLine();
    Store.list().then(function (items) {
      var ul = $('histList'); ul.textContent = ''; $('histEmpty').hidden = items.length > 0;
      cmpSel = cmpSel.filter(function (id) { return items.some(function (it) { return it.id === id; }); }); updCmpBtn();
      var bl = {}; items.forEach(function (it) { if (it.meta.building && it.meta.kind !== 'door' && it.meta.kind !== 'static') bl[it.meta.building] = 1; });
      var bs = $('bldSel'), keep = bs.value; bs.textContent = ''; Object.keys(bl).sort().forEach(function (v) { var op = document.createElement('option'); op.value = v; op.textContent = v; bs.appendChild(op); }); if (keep && bl[keep]) bs.value = keep;
      $('btnBld').disabled = !Object.keys(bl).length; bs.disabled = !Object.keys(bl).length;
      items.forEach(function (it) {
        var li = el('li'), info = el('div', 'info'), s = it.summary || {};
        var cb = el('input'); cb.type = 'checkbox'; cb.className = 'cmp-cb'; cb.setAttribute('aria-label', 'Select for compare'); cb.checked = cmpSel.indexOf(it.id) >= 0;
        cb.addEventListener('change', function () { if (cb.checked) { if (cmpSel.indexOf(it.id) < 0) cmpSel.push(it.id); } else cmpSel = cmpSel.filter(function (x) { return x !== it.id; }); updCmpBtn(); });
        li.appendChild(cb);
        var title = el('b', '', [it.meta.building, it.meta.lift || 'Lift'].filter(Boolean).join(' · ') + ' — ' + it.meta.date + (it.meta.byUser ? ' · by ' + it.meta.byUser : '')); info.appendChild(title);
        if (s.kind === 'static') info.appendChild(el('span', 'muted small', '📈 Still · ' + (s.dur || 0).toFixed(0) + ' s · rms Z ' + (s.rmsZ || 0).toFixed(2) + ' mg' + (s.peakF ? ' · peak ' + s.peakF.toFixed(1) + ' Hz' : '')));
        else if (s.kind === 'door') info.appendChild(el('span', 'muted small', '🚪 Door ' + (s.action || '') + ' · ' + s.count + ' movement(s) · cycle ' + (s.cycle || 0).toFixed(1) + ' s' + (s.maxDb !== null && s.maxDb !== undefined ? ' · ' + s.maxDb.toFixed(0) + ' dB(A)' : '') + (it.meta.demo ? ' · DEMO' : '')));
        else info.appendChild(el('span', 'muted small hist-line', (s.dir === 'up' ? '↑ ' : '↓ ') + (s.height || 0).toFixed(1) + ' m · ' + (s.vPeak || 0).toFixed(2) + ' m/s · a ' + (s.aMax || 0).toFixed(2) + ' · j ' + (s.jMax || 0).toFixed(1) + (it.meta.demo ? ' · DEMO' : '')));
        info.addEventListener('click', function () { openRecord(it.id); });
        var st = chip(s.allOk ? '✓' : '✗', s.allOk ? 'ok' : 'bad'); st.title = s.allOk ? 'All within limits' : 'Some limits exceeded';
        var del = el('button', 'btn small-btn danger-o', 'Delete'); del.setAttribute('aria-label', 'Delete record');
        del.addEventListener('click', function () { Analyzer.forget('r' + it.id); Store.remove(it.id).then(renderHistory); });
        // v2.5.1: actions in their own row so the title and the numbers get the full card width on a phone
        var act = el('div', 'hist-act'); act.appendChild(st);
        var sc = syncChip(it); if (sc) act.appendChild(sc);
        act.appendChild(del); li.appendChild(info); li.appendChild(act); ul.appendChild(li);
      });
    });
  }
  var cmpSel = [], cmpLast = null;
  function updCmpBtn() { var b = $('btnCompare'); b.textContent = 'Compare selected (' + cmpSel.length + ')'; b.disabled = cmpSel.length < 2; $('btnBA').disabled = cmpSel.length < 2; $('btnBA').textContent = 'Before / After (' + cmpSel.length + ')'; }
  $('btnCompare').addEventListener('click', function () {
    $('cmpCard').hidden = false; $('cmpFind').textContent = 'Analysing…';
    Promise.all(cmpSel.map(function (id) { return Store.get(id); })).then(function (recs) {
      var items = [];
      return Promise.all(recs.map(function (r) { if (!r || r.meta.kind === 'door' || r.meta.kind === 'static') return null; return Analyzer.analyze(r.raw, analysisOpts(r.meta), { cid: 'r' + r.id }).then(function (o) { items.push({ meta: r.meta, res: o.res }); }).catch(function () { /* skip */ }); })).then(function () { return items; });
    }).then(function (items) {
      if (items.length < 2) { $('cmpFind').textContent = 'At least two ride records could be analysed.'; return; }
      var keys = {}; items.forEach(function (it) { keys[(it.meta.building || '') + '|' + (it.meta.lift || '')] = 1; });
      var C = LiftSource.compare(items, liftObj(), effLimits());
      if (Object.keys(keys).length > 1) C.warnings.unshift('The selected records are from different lifts (building / lift ID). Compare runs of one lift only.');
      cmpLast = C; renderCompare(C); $('cmpCard').scrollIntoView({ block: 'start' });
    });
  });
  $('cmpClose').addEventListener('click', function () { $('cmpCard').hidden = true; cmpLast = null; });
  function renderCompare(C) {
    var w = $('cmpWarn'); w.textContent = ''; C.warnings.forEach(function (t) { w.appendChild(el('div', 'alert', '⚠ ' + t)); });
    renderFindings($('cmpFind'), C.findings.length ? C.findings : [{ title: 'No pattern common to these runs', level: 'low', evidence: ['No event height repeats and no frequency follows the speed.'], check: [] }]);
    table('cmpRuns', ['Run', 'Speed', 'Height', 'A95 Z', 'A95 X', 'A95 Y'], C.runs.map(function (r) { return [r.label, r.v.toFixed(2) + ' m/s', r.height.toFixed(1) + ' m', r.a95.z.toFixed(1), r.a95.x.toFixed(1), r.a95.y.toFixed(1)]; }));
    table('cmpRec', ['Height (from bottom)', 'Runs', 'Directions', 'Axis', 'Max p-p (mg)'], C.recurring.slice(0, 10).map(function (c) { return [c.posAbs.toFixed(1) + ' m', String(c.runs), c.dirs.join(' + '), c.axes.join('/').toUpperCase(), c.maxMg.toFixed(1)]; }));
    $('cmpRec').parentNode.hidden = !C.recurring.length;
    drawCompare(C);
  }
  function drawCompare(C) {
    var cv = $('cmpChart'); if (!cv.clientWidth) return;
    var cols = ['#0b63c4', '#d9480f', '#2b8a3e', '#7048e8', '#ad1457', '#00838f'];
    Charts.draw(cv, { title: 'Vibration events against height (each dot = one event)', xlabel: 'Height above the lowest point (m)', ylabel: 'p-p (mg)', font: 12, ymin: 0,
      series: C.runs.map(function (r, k) { var ev = r.events.slice().sort(function (a, b) { return a.posAbs - b.posAbs; }); return { x: ev.map(function (e) { return e.posAbs; }), y: ev.map(function (e) { return e.mg; }), label: r.label, marker: true, line: false, color: cols[k % cols.length] }; }),
      vlines: C.recurring.slice(0, 6).map(function (c) { return { x: c.posAbs, label: c.posAbs.toFixed(1) + ' m', color: '#c4302b' }; }) });
  }
  function openRecord(id) {
    Store.get(id).then(function (r) {
      if (!r) return;
      var cid = 'r' + r.id;
      if (r.meta.kind === 'static') {
        return Analyzer.stat(r.raw, {}).then(function (st) { current = { id: r.id, meta: r.meta, raw: r.raw, res: null, stat: st, cid: cid }; renderResults(); showTab('results'); });
      }
      if (r.meta.kind === 'door') {
        return Analyzer.door(r.raw, doorOpts(r.meta)).then(function (d) { current = { id: r.id, meta: r.meta, raw: r.raw, res: null, door: d, cid: cid }; renderResults(); showTab('results'); });
      }
      setBusy(true); showTab('results');
      return runAnalysis(r.raw, r.meta, cid).then(function (o) {
        current = { id: r.id, meta: r.meta, raw: r.raw, res: o.res, src: o.src, cid: cid }; anaSeq++; setBusy(false); renderResults();
        // v2.4.3: a newer analysis (e.g. the piecewise speed method) can change the numbers of an old record; keep the History list in step
        try { var ns = summarize(o.res); if (JSON.stringify(ns) !== JSON.stringify(r.summary || {})) Store.updateMeta(r.id, r.meta, ns).then(function () { renderHistory(); }); } catch (e2) { /* ignore */ }
      }).catch(function (e) { setBusy(false); $('exportMsg').textContent = '⚠ ' + e.message; });
    });
  }
  $('btnClearAll').addEventListener('click', function () {
    var b = $('btnClearAll');
    if (!clearArmed) { clearArmed = true; b.textContent = 'Sure? Tap again'; setTimeout(function () { clearArmed = false; b.textContent = 'Delete all'; }, 3000); return; }
    clearArmed = false; b.textContent = 'Delete all'; Store.clear().then(renderHistory);
  });

  /* ---------------- settings form ---------------- */
  var limitMap = { lAccel: 'accel', lDecel: 'decel', lJerk: 'jerk', lA95v: 'a95v', lA95h: 'a95h', lMaxv: 'maxv', lMaxh: 'maxh', lComfort: 'comfort',
    lSound: 'sound', lSoundHi: 'soundHi', lSpeedLo: 'speedLo', lSpeedHi: 'speedHi' };
  function fillLimits() {
    var man = S.limitSet === 'manual', L = effLimits();
    Object.keys(limitMap).forEach(function (id) { $(id).value = L[limitMap[id]]; $(id).disabled = !man; });
    $('lsRef').classList.toggle('active', !man); $('lsMan').classList.toggle('active', man);
    $('btnLimitsReset').hidden = !man;
    $('limMsg').textContent = man ? 'Manual set in use. Results, charts and the PDF use these values.' : 'Reference set in use (read-only). Tap Manual to enter your own values.';
  }
  function fillSettings() {
    $('sTheme').value = S.theme; $('sSource').value = S.source; $('sDemoSpeed').value = String(S.demoSpeed);
    fillLimits();
    $('aLp').value = S.lpDyn; $('aTau').value = S.tau; $('aBaro').checked = !!S.useBaro; $('aRoller').value = S.rollerDia; $('aSheave').value = S.sheaveDia;
    $('dRoping').value = String(S.lift.roping || '1'); $('dGear').value = S.lift.gear; $('dPoles').value = S.lift.poles; $('dRail').value = S.lift.rail; $('dBracket').value = S.lift.bracket;
    $('sOperator').value = S.operator; $('sOrg').value = S.org; $('sInstr').value = S.instr;
    $('fSound').checked = S.recSound !== false; $('sOffset').value = Number(S.soundOffset).toFixed(1); renderCal();
    renderCheck(S.lastCheck);
  }
  $('sTheme').addEventListener('change', function () { S.theme = this.value; save(); applyTheme(); });
  $('sSource').addEventListener('change', function () { S.source = this.value; save(); refreshSensors(); });
  $('sDemoSpeed').addEventListener('change', function () { S.demoSpeed = Number(this.value) || 1; save(); });
  Object.keys(limitMap).forEach(function (id) {
    $(id).addEventListener('change', function () {
      if (S.limitSet !== 'manual') return;
      var v = parseFloat(this.value); if (!isFinite(v) || v <= 0) { this.value = S.limitsManual[limitMap[id]]; return; }
      S.limitsManual[limitMap[id]] = v; save(); reanalyze(false);
    });
  });
  $('lsRef').addEventListener('click', function () { S.limitSet = 'reference'; save(); fillLimits(); reanalyze(false); });
  $('lsMan').addEventListener('click', function () { S.limitSet = 'manual'; save(); fillLimits(); reanalyze(false); });
  $('btnLimitsReset').addEventListener('click', function () { S.limitsManual = Object.assign({}, Core.DEFAULT_LIMITS); save(); fillLimits(); reanalyze(false); });
  [['dRoping', 'roping'], ['dGear', 'gear'], ['dPoles', 'poles'], ['dRail', 'rail'], ['dBracket', 'bracket']].forEach(function (p) {
    $(p[0]).addEventListener('change', function () { S.lift[p[1]] = this.value; save(); reanalyze(false); });
  });
  /* ---- sound settings ---- */
  function renderCal() { var c = $('calChip'); c.textContent = S.soundCal ? 'Calibrated' : 'Not calibrated'; c.className = 'chip ' + (S.soundCal ? 'ok' : 'warn'); }
  $('fSound').addEventListener('change', function () { S.recSound = this.checked; save(); });
  $('sOffset').addEventListener('change', function () { var v = parseFloat(this.value); if (!isFinite(v)) { this.value = S.soundOffset; return; } S.soundOffset = v; save(); reanalyze(false); });
  $('btnCal').addEventListener('click', function () {
    var meter = parseFloat($('sMeter').value);
    if (!isFinite(meter) || meter < 20 || meter > 130) { $('calMsg').textContent = 'Type the sound level meter reading (dB(A)) first.'; return; }
    if (!window.Mic || !Mic.supported()) { $('calMsg').textContent = 'No microphone access on this device.'; return; }
    $('calMsg').textContent = 'Measuring for 5 seconds… keep the noise steady.'; $('btnCal').disabled = true;
    Mic.measure(5).then(function (lv) {
      $('btnCal').disabled = false;
      if (lv === null) { $('calMsg').textContent = 'No sound data arrived.'; return; }
      S.soundOffset = Math.round((meter - lv) * 10) / 10; S.soundCal = true; save();
      $('sOffset').value = S.soundOffset.toFixed(1); renderCal(); reanalyze(false);
      $('calMsg').textContent = 'Calibrated: offset ' + S.soundOffset.toFixed(1) + ' dB. New and old records now use it.';
    }).catch(function (e) { $('btnCal').disabled = false; $('calMsg').textContent = 'Microphone error: ' + (e && e.message || e); });
  });
  $('btnSndTest').addEventListener('click', function () {
    if (!window.Mic || !Mic.supported()) { $('calMsg').textContent = 'No microphone access on this device.'; return; }
    $('calMsg').textContent = 'Listening for 3 seconds…';
    Mic.measure(3).then(function (lv) { $('calMsg').textContent = lv === null ? 'No sound data arrived.' : 'Microphone works: about ' + (lv + Number(S.soundOffset)).toFixed(1) + ' dB(A)' + (S.soundCal ? '' : ' (uncalibrated)') + '.'; })
      .catch(function (e) { $('calMsg').textContent = 'Microphone error: ' + (e && e.message || e); });
  });
  $('aLp').addEventListener('change', function () { var v = parseFloat(this.value); if (!(v >= 1 && v <= 20)) { this.value = S.lpDyn; return; } S.lpDyn = v; save(); reanalyze(false); });
  $('aTau').addEventListener('change', function () { var v = parseFloat(this.value); if (!(v >= 0.5 && v <= 10)) { this.value = S.tau; return; } S.tau = v; save(); reanalyze(false); });
  $('aBaro').addEventListener('change', function () { S.useBaro = this.checked; save(); reanalyze(false); });
  $('aRoller').addEventListener('change', function () { S.rollerDia = this.value; save(); reanalyze(false); });
  $('aSheave').addEventListener('change', function () { S.sheaveDia = this.value; save(); reanalyze(false); });
  [['sOperator', 'operator'], ['sOrg', 'org'], ['sInstr', 'instr']].forEach(function (p) { $(p[0]).addEventListener('change', function () { S[p[1]] = this.value.trim(); save(); }); });

  /* ---------------- sensor check (ISO 18738 4.6.3 style) ---------------- */
  // v2.5.1: what each sensor-check value means, its limit, and what to do when it fails (limits match Core.staticCheck)
  var CHECK_INFO = {
    rate: { limit: '≥ 95 Hz (≥ 180 Hz best)', good: 'Enough samples for ride vibration.', bad: 'Too few samples: motor and guide vibration above ~40 Hz is missed.', fix: 'Turn off battery saver, close other apps and run the check again.' },
    grav: { limit: '9.66 – 9.95 m/s² (± 1.5 %)', good: 'Sensor reads gravity correctly. A small offset is removed in every measurement.', bad: 'Sensor reads gravity wrongly: speed, height and acceleration may be off.', fix: 'Put the phone flat on a hard table and repeat. If it stays out, use another phone.' },
    res: { limit: '≤ 10 mm/s² (ISO 18738: 5–10)', good: 'Fine steps: small vibration and jerk are captured.', bad: 'Coarse steps: small vibration and jerk come out in jumps.', fix: 'Use another phone for vibration work; speed and height are still usable.' },
    noise: { limit: '≤ 30 mm/s² on each axis', good: 'Quiet sensor.', bad: 'The phone shook during the check or the sensor is noisy.', fix: 'Hard, still surface; nobody walking near; fan off; do not touch the phone for 10 s.' },
    nf: { limit: '≤ 8 mg', good: 'Vibration above 2 × this value is reliable.', bad: 'High noise floor: vibration below 2 × this value is not reliable.', fix: 'Repeat on a hard table. If it stays high, treat low vibration values as indication only.' }
  };
  function renderCheck(c) {
    var tb = $('checkTbl'); tb.textContent = '';
    var st = $('checkState');
    if (!c) { st.hidden = true; return; }
    st.hidden = false; st.textContent = (c.ok ? '✓ Passed' : '⚠ Warnings') + ' · ' + c.date; st.className = 'chip ' + (c.ok ? 'ok' : 'warn');
    var hr = el('tr'); ['Check', 'Result', 'Note'].forEach(function (h) { hr.appendChild(el('th', '', h)); }); tb.appendChild(hr);
    c.checks.forEach(function (k) {
      var lim = CHECK_INFO[k.key] || {}, tr = el('tr'); tr.appendChild(td(k.label));
      var cell = el('td'); cell.appendChild(chip((k.ok ? '✓ ' : '⚠ ') + k.value, k.ok ? 'ok' : 'warn')); tr.appendChild(cell);
      var nt = el('td', 'muted check-note');
      if (lim.limit) nt.appendChild(el('span', 'check-lim', 'Limit: ' + lim.limit));
      nt.appendChild(el('span', '', k.ok ? (lim.good || k.note) : (lim.bad || k.note)));
      if (!k.ok && lim.fix) nt.appendChild(el('span', 'check-fix', '→ ' + lim.fix));
      tr.appendChild(nt); tb.appendChild(tr);
    });
  }
  $('btnCheck').addEventListener('click', function () {
    if (rec || checking) return;
    if (!sensorInfo || !sensorInfo.accel) { $('checkMsg').textContent = sensorInfo && sensorInfo.error ? sensorInfo.error : 'No accelerometer found.'; return; }
    checking = true; $('btnCheck').disabled = true; $('btnStart').disabled = true;
    $('checkMsg').textContent = 'Keep the phone flat and still for 10 seconds…';
    var buf = { t: [], ax: [], ay: [], az: [], pt: [], p: [] }, ctrl = null, finished = false, tick = null, wd = null, t0 = Date.now();
    var demo = sensorInfo.mode === 'demo', wait = 10.4 * 1000 / (demo ? (S.demoSpeed || 1) : 1);
    function done() { checking = false; $('btnCheck').disabled = false; setRecUI('idle'); }
    // Live progress: shows whether samples are really arriving from the sensor.
    tick = setInterval(function () {
      if (finished) return;
      var sec = Math.min(10, Math.round((Date.now() - t0) / 1000));
      $('checkMsg').textContent = (Sensors.fallback ? '(' + Sensors.fallback + ') ' : '') + 'Keep the phone flat and still… ' + sec + ' / 10 s · ' + buf.t.length + ' samples' + (buf.t.length === 0 && sec >= 3 ? ' (no data yet)' : '');
    }, 500);
    function finish() {
      if (finished) return; finished = true;
      clearInterval(tick); clearTimeout(wd);
      // stop() must never block the result: give it at most 2 s
      var stopP = Promise.race([Promise.resolve(ctrl ? ctrl.stop() : null).catch(function () { }), new Promise(function (r) { setTimeout(r, 2000); })]);
      stopP.then(function () {
        try {
          if (!ctrl) throw new Error('The sensor did not start (stage: ' + (Sensors.stage || '?') + ').');
          if (buf.t.length < 50) throw new Error('Only ' + buf.t.length + ' samples arrived in 10 s. Close other sensor apps, turn off battery saver, then try again.');
          var r = Core.staticCheck(buf);
          S.lastCheck = { date: fmtDate(Date.now()), ok: r.ok, checks: r.checks, nfZ: r.nfZ, rate: r.rate }; save();
          renderCheck(S.lastCheck);
          $('checkMsg').textContent = r.ok ? 'Sensor check passed.' : 'Sensor check finished with warnings. See the table.';
        } catch (e) { $('checkMsg').textContent = '⚠ ' + e.message; }
      }).then(done, done);
    }
    // Watchdog: runs from the click, independent of whether the plugin ever answers start().
    wd = setTimeout(finish, wait + 2500);
    Sensors.start(sensorInfo, { speed: S.demoSpeed, still: 10, seed: 5 }, function (b) {
      if (finished) return;
      for (var k = 0; k < b.t.length; k++) { buf.t.push(b.t[k]); buf.ax.push(b.ax[k]); buf.ay.push(b.ay[k]); buf.az.push(b.az[k]); }
    }, finish).then(function (c) {
      ctrl = c;
      if (finished) { try { c.stop(); } catch (e) { /* ignore */ } return; }
      clearTimeout(wd); setTimeout(finish, Math.max(0, wait + 800 - (Date.now() - t0)));
    }).catch(function (e) {
      if (finished) return; finished = true; clearInterval(tick); clearTimeout(wd);
      $('checkMsg').textContent = 'Could not start the sensor: ' + (e && e.message || e); done();
    });
  });

  /* ---------------- cloud: sign-in, sync outbox, admin ---------------- */
  var syncing = false, DEVICE = (function () {
    try { var d = localStorage.getItem('liftmeter.device'); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6); localStorage.setItem('liftmeter.device', d); } return d; }
    catch (e) { return 'dev' + Math.random().toString(36).slice(2, 10); }
  })();
  function clientIdOf(it) { return DEVICE + '-' + it.created; }
  function sendable(it) { return Backend.configured() && !!it.meta && it.meta.kind !== 'door' && it.meta.kind !== 'static' && !it.meta.imported && !(it.meta.demo && !Backend.isDemo()); }   // fictional sensor data is never sent to a real cloud
  function syncChip(it) {   // returns a chip or a Send button for a history row
    if (!sendable(it) || !Backend.signedIn()) return null;
    var c = it.cloud || {}, k;
    if (c.state === 'done') { k = chip('☁ Sent', 'ok'); k.title = 'Sent to the administrator'; k.classList.add('sync'); return k; }
    if (c.state === 'pending') { k = chip('☁ Queued', 'warn'); k.title = 'Will be sent when the internet is available' + (c.msg ? ' (' + c.msg + ')' : ''); k.classList.add('sync'); return k; }
    var b = el('button', 'btn small-btn sync-btn', c.state === 'error' ? 'Retry send' : 'Send');
    if (c.state === 'error') b.title = 'Not accepted by the server: ' + (c.msg || '');
    b.addEventListener('click', function () { b.disabled = true; sendRecord(it.id).then(function (m) { $('impMsg').textContent = m; renderHistory(); }); });
    return b;
  }
  function sendRecord(id) {
    return Store.setCloud(id, { state: 'pending', queuedAt: Date.now() }).then(function () { return syncFlush(); }).then(function (r) {
      return Store.get(id).then(function (x) {
        var c = (x && x.cloud) || {};
        if (c.state === 'done') return 'Sent to the administrator ✓';
        if (c.state === 'error') return '⚠ Not accepted: ' + (c.msg || r.msg);
        return 'No connection now — queued. It will be sent automatically when the internet is back.' + (c.msg ? ' (' + c.msg + ')' : '');
      });
    });
  }
  function updateSyncLine() {
    var ln = $('syncLine');
    if (!Backend.configured()) { ln.hidden = true; return; }
    ln.hidden = false;
    if (!Backend.signedIn()) { ln.textContent = 'Cloud: signed out.'; return; }
    Store.list().then(function (items) {
      var q = items.filter(function (it) { return sendable(it) && it.cloud && it.cloud.state === 'pending'; }).length;
      ln.textContent = 'Records stay on this phone. Tap Send to send one to the administrator.' + (q ? ' ' + q + ' queued, waiting for internet.' : '');
    });
  }
  function syncFlush(manual) {
    if (syncing || !Backend.signedIn()) return Promise.resolve({ sent: 0, left: 0 });
    syncing = true; var sent = 0, msg = '';
    return Store.list().then(function (items) {
      var todo = items.filter(function (it) { return sendable(it) && it.cloud && it.cloud.state === 'pending'; }).reverse();   // only records the user chose to send
      var stop = false, chain = Promise.resolve();
      todo.forEach(function (it) {
        chain = chain.then(function () {
          if (stop) return;
          return Store.get(it.id).then(function (r) {
            if (!r) return;
            return Backend.upload({ clientId: clientIdOf(it), meta: r.meta, summary: it.summary || {}, raw: r.raw }).then(function (o) { sent++; return Store.setCloud(it.id, { state: 'done', cid: o.id, at: Date.now() }); })
              .catch(function (e) {
                msg = e.message;
                if (e.code === 'NET' || e.code === 'URL' || e.code === 'AUTH' || e.code === 'SETUP' || e.code === 'SERVER') { stop = true; return Store.setCloud(it.id, { state: 'pending', msg: e.message }); }
                return Store.setCloud(it.id, { state: 'error', msg: e.message });
              });
          });
        });
      });
      return chain;
    }).catch(function (e) { msg = e && e.message || String(e); }).then(function () {
      syncing = false; updateSyncLine(); if (activeTab === 'history') renderHistory();
      return Store.list().then(function (items) { return { sent: sent, msg: msg, left: items.filter(function (it) { return sendable(it) && it.cloud && it.cloud.state === 'pending'; }).length }; });
    });
  }
  window.addEventListener('online', function () { syncFlush(); });
  setInterval(function () { syncFlush(); }, 60000);

  function cloudUI() {
    var cfgd = Backend.configured(), signed = Backend.signedIn();
    var c = $('cloudChip');
    if (!cfgd) { c.textContent = 'Not connected'; c.className = 'chip'; }
    else if (signed) { c.textContent = '✓ ' + (Backend.name() || Backend.user()) + ' · ' + Backend.role() + (Backend.isDemo() ? ' · DEMO' : ''); c.className = 'chip ok'; }
    else { c.textContent = 'Signed out'; c.className = 'chip warn'; }
    $('cUrl').value = Backend.url(); $('cUrl').disabled = Backend.urlLocked(); $('cSave').hidden = Backend.urlLocked();
    $('cSync').disabled = !signed; $('cLogout').disabled = !signed;
    $('cPwBox').hidden = !signed; $('cDemoBox').hidden = !Backend.isDemo();
    $('tabAdmin').hidden = !Backend.isAdmin();
    $('sgUsers').hidden = !Backend.isAdmin();   // v2.5.3: requests and users live in Settings → Users (admin only)
    if (!Backend.isAdmin() && $('sgUsers').classList.contains('active') && window.__showSettingsGroup) window.__showSettingsGroup('general');
    if (Backend.isAdmin()) pollRequests(); else $('adBadge').hidden = true;
    updateSendBtn();
    if (activeTab === 'admin' && !Backend.isAdmin()) showTab('measure');
    var need = cfgd && !signed;
    $('loginOv').hidden = !need;
    $('lgOffline').hidden = !need || Backend.urlLocked();
    updateSyncLine();
  }
  window.addEventListener('lrm-auth', function () { cloudUI(); });
  $('cSave').addEventListener('click', function () {
    var u = $('cUrl').value.trim();
    if (u && !Backend.validUrl(u)) { $('cMsg').textContent = '⚠ The URL must look like https://script.google.com/macros/s/…/exec (or type demo).'; return; }
    Backend.setUrl(u); cloudUI(); $('cMsg').textContent = u ? 'Saved. Please sign in.' : 'Cloud disconnected. Records stay on this phone.';
  });
  $('cLogout').addEventListener('click', function () { Backend.logout(); cloudUI(); $('cMsg').textContent = 'Signed out.'; });
  $('cSync').addEventListener('click', function () {
    $('cMsg').textContent = 'Sending…';
    syncFlush().then(function (r) { $('cMsg').textContent = r.left ? '⚠ ' + r.left + ' record(s) still queued' + (r.msg ? ': ' + r.msg : '') : (r.sent ? r.sent + ' record(s) sent ✓' : 'Nothing is queued. Use Send on a record to send it.'); });
  });
  $('cPw').addEventListener('click', function () {
    $('cPwMsg').textContent = '…';
    Backend.changePassword($('cOld').value, $('cNew').value).then(function () { $('cPwMsg').textContent = 'Password changed ✓'; $('cOld').value = ''; $('cNew').value = ''; })
      .catch(function (e) { $('cPwMsg').textContent = '⚠ ' + e.message; });
  });
  $('cDemoReset').addEventListener('click', function () { Backend.resetDemo(); Backend.logout(); cloudUI(); $('cMsg').textContent = 'Demo data cleared.'; });
  $('lgOffline').addEventListener('click', function () { Backend.setUrl(''); cloudUI(); });
  function loginView(req) { $('loginForm').hidden = req; $('reqForm').hidden = !req; $('lgMsg').hidden = true; $('rqMsg').hidden = true; }
  $('toReq').addEventListener('click', function () { loginView(true); $('rqName').focus(); });
  $('toLogin').addEventListener('click', function () { loginView(false); });
  $('reqForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var m = $('rqMsg'); m.hidden = true; m.className = 'alert';
    if ($('rqPass').value !== $('rqPass2').value) { m.textContent = '⚠ The two passwords are different.'; m.hidden = false; return; }
    $('rqGo').disabled = true;
    Backend.requestAccess({ name: $('rqName').value.trim(), username: $('rqId').value.trim(), section: $('rqSection').value.trim(), email: $('rqEmail').value.trim(), password: $('rqPass').value }).then(function (o) {
      loginView(false); $('lgUser').value = o.username; $('rqPass').value = ''; $('rqPass2').value = '';
      var lm = $('lgMsg'); lm.className = 'alert info'; lm.textContent = '✓ ' + o.message; lm.hidden = false;
    }).catch(function (e) { m.textContent = '⚠ ' + e.message; m.hidden = false; }).then(function () { $('rqGo').disabled = false; });
  });
  $('loginForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var m = $('lgMsg'); m.hidden = true; m.className = 'alert'; $('lgGo').disabled = true;
    Backend.login($('lgUser').value.trim(), $('lgPass').value).then(function () {
      $('lgPass').value = ''; cloudUI(); syncFlush(); if (Backend.isAdmin()) { showTab('admin'); }
    }).catch(function (e) { m.textContent = '⚠ ' + e.message; m.hidden = false; }).then(function () { $('lgGo').disabled = false; });
  });

  /* ---- admin: all records + users ---- */
  var adRows = [], adArmed = null;
  function adErr(e) { $('adMsg').textContent = '⚠ ' + (e && e.message || e); }
  function refreshAdmin() {
    if (!Backend.isAdmin()) return Promise.resolve();
    $('adMsg').textContent = 'Loading…';
    return Backend.list({ q: $('adQ').value.trim(), user: $('adUser').value, dir: $('adDir').value }).then(function (o) {
      adRows = o.rows;
      var sel = $('adUser'), cur = sel.value, have = Array.prototype.map.call(sel.options, function (x) { return x.value; }).slice(1).join(',');
      if (have !== o.users.join(',')) { sel.textContent = ''; var all = el('option', '', 'All users'); all.value = ''; sel.appendChild(all); o.users.forEach(function (u) { var op = el('option', '', u); op.value = u; sel.appendChild(op); }); sel.value = cur; }
      renderAdminTable(o.total);
    }).catch(adErr);
  }
  // v2.4.4: Google Sheets sends dates like "Thu Dec 03 2026 14:00:00 GMT+0600 (Bangladesh Standard Time)"; show only date and time
  function adDate(v) {
    if (v === '' || v == null) return '–';
    var d = new Date(v);
    if (isNaN(d)) { d = new Date(String(v).replace(/\s*GMT.*$/, '')); }
    return isNaN(d) ? String(v).replace(/\s*GMT.*$/, '') : fmtDate(d);
  }
  window.__adDate = adDate;
  var adTotal = 0;
  function renderAdminTable(total) {
    adTotal = total; adSelUpdate();
    var tb = $('adTbl'); tb.textContent = ''; tb.className = 'ad-cards';
    var hr = el('tr'); ['', 'Date', 'User', 'Building', 'Lift', 'Dir', 'H (m)', 'v (m/s)', 'a (m/s²)', 'Jerk', 'A95 z (mg)', 'Limits'].forEach(function (h, i) { var th = el('th', i >= 6 && i <= 10 ? 'num' : '', h); hr.appendChild(th); }); tb.appendChild(hr);
    adRows.forEach(function (r) {
      var tr = el('tr'), ac = el('td', 'row-actions'), LB = ['', 'Date', 'User', 'Building', 'Lift', 'Dir', 'H (m)', 'v (m/s)', 'a (m/s²)', 'Jerk', 'A95 z (mg)', 'Limits'];
      tr.appendChild(ac); tr.appendChild(td(adDate(r.date))); tr.appendChild(td(r.user)); tr.appendChild(td(r.building)); tr.appendChild(td(r.lift)); tr.appendChild(td(r.dir === 'up' ? '↑ UP' : '↓ DOWN'));
      [r.height, r.vPeak, r.aMax, r.jMax].forEach(function (v, i) { tr.appendChild(td(v === '' ? '–' : Number(v).toFixed(i === 0 ? 1 : 2), 'num')); });
      tr.appendChild(td(r.a95z === '' ? '–' : Number(r.a95z).toFixed(1), 'num'));
      var okc = el('td');
      setTimeout(function () { Array.prototype.forEach.call(tr.children, function (c, k) { if (LB[k]) c.setAttribute('data-l', LB[k]); }); }, 0); okc.appendChild(chip(r.allOk === 'yes' ? '✓' : '✗', r.allOk === 'yes' ? 'ok' : 'bad')); if (r.demo === 'yes') okc.appendChild(chip('DEMO', 'warn')); tr.appendChild(okc);
      var cb = el('input', 'ad-cb'); cb.type = 'checkbox'; cb.checked = !!adSel[r.id]; cb.setAttribute('aria-label', 'Select for Before / After');
      cb.addEventListener('change', function () { if (cb.checked) adSel[r.id] = r; else delete adSel[r.id]; tr.classList.toggle('ad-sel', cb.checked); adSelUpdate(); });
      if (cb.checked) tr.classList.add('ad-sel'); ac.appendChild(cb);
      var open = el('button', 'btn small-btn primary', 'Open'), del = el('button', 'btn small-btn danger-o', 'Delete');
      open.addEventListener('click', function () { openCloud(r); });
      del.addEventListener('click', function () {
        if (adArmed !== r.id) { adArmed = r.id; del.textContent = 'Sure?'; setTimeout(function () { if (adArmed === r.id) { adArmed = null; del.textContent = 'Delete'; } }, 3000); return; }
        adArmed = null; Backend.remove(r.id).then(refreshAdmin).catch(adErr);
      });
      ac.appendChild(open); ac.appendChild(del); tb.appendChild(tr);
    });
    $('adMsg').textContent = total + ' record(s)' + (total > adRows.length ? ' — showing the newest ' + adRows.length : '') + '.';
  }
  // v2.5.3: Before / After on team records (admin)
  var adSel = {};
  function adSelUpdate() {
    var n = Object.keys(adSel).length;
    $('adBA').disabled = n < 2; $('adBA').textContent = 'Before / After (' + n + ')'; $('adClr').hidden = !n;
  }
  function loadCloudItem(r) {
    return Backend.get(r.id).then(function (o) {
      var raw = { t: Float64Array.from(o.raw.t), ax: Float32Array.from(o.raw.ax), ay: Float32Array.from(o.raw.ay), az: Float32Array.from(o.raw.az), pt: Float64Array.from(o.raw.pt || []), p: Float64Array.from(o.raw.p || []) };
      if (o.raw.snd) raw.snd = o.raw.snd;
      var meta = Object.assign({}, o.meta); if (!meta.date && r.date) meta.date = adDate(r.date);
      return runAnalysis(raw, meta, 'c' + o.id).then(function (a) { return { meta: meta, res: a.res, created: r.uploadedAt || 0, id: 'c' + o.id, owner: o.owner }; });
    });
  }
  $('adBA').addEventListener('click', function () {
    var rows = Object.keys(adSel).map(function (k) { return adSel[k]; }); if (rows.length < 2) return;
    window.BAStart(function () {
      var done = 0, out = [];
      // one after the other: a phone on mobile data copes better than with many parallel downloads
      return rows.reduce(function (p, r) { return p.then(function () { $('baMsg').textContent = 'Downloading ' + (++done) + ' / ' + rows.length + '…'; return loadCloudItem(r).then(function (it) { out.push(it); }); }); }, Promise.resolve()).then(function () { return out; });
    }, $('adBAHost'));
  });
  $('adClr').addEventListener('click', function () { adSel = {}; adSelUpdate(); renderAdminTable(adTotal); });
  function openCloud(r) {
    $('adMsg').textContent = 'Downloading…';
    Backend.get(r.id).then(function (o) {
      var raw = { t: Float64Array.from(o.raw.t), ax: Float32Array.from(o.raw.ax), ay: Float32Array.from(o.raw.ay), az: Float32Array.from(o.raw.az), pt: Float64Array.from(o.raw.pt || []), p: Float64Array.from(o.raw.p || []) };
      if (o.raw.snd) raw.snd = o.raw.snd;
      return runAnalysis(raw, o.meta, 'c' + o.id).then(function (a) {
        current = { id: undefined, cloudId: o.id, owner: o.owner, meta: o.meta, raw: raw, res: a.res, src: a.src, cid: 'c' + o.id }; anaSeq++;
        $('adMsg').textContent = ''; renderResults(); showTab('results');
      });
    }).catch(adErr);
  }
  ['adQ', 'adUser', 'adDir'].forEach(function (id) { $(id).addEventListener('change', refreshAdmin); });
  $('adQ').addEventListener('search', refreshAdmin);
  $('adRefresh').addEventListener('click', function () { refreshAdmin(); refreshUsers(); });
  $('adRqGo').addEventListener('click', function () { showTab('settings'); if (window.__showSettingsGroup) window.__showSettingsGroup('users'); refreshUsers(); });
  $('adCsv').addEventListener('click', function () {
    if (!adRows.length) { $('adMsg').textContent = 'Nothing to export.'; return; }
    var cols = ['date', 'user', 'building', 'lift', 'from', 'to', 'dir', 'height', 'vPeak', 'v95', 'aMax', 'dMax', 'jMax', 'a95z', 'allOk', 'demo', 'uploadedAt'];
    var q = function (v) { v = String(v === undefined ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [cols.join(',')].concat(adRows.map(function (r) { return cols.map(function (c) { return q(c === 'uploadedAt' ? new Date(r[c]).toISOString() : r[c]); }).join(','); }));
    saveFile('LiftRide_team_summary.csv', 'text/csv', '﻿' + lines.join('\r\n')).then(function (m) { $('adMsg').textContent = m; }).catch(adErr);
  });
  var lastPending = -1, pollTimer = null;
  function setBadge(n) {
    var b = $('adBadge'); b.hidden = !n; b.textContent = n ? String(n) : '';
    var sb = $('sgBadge'); sb.hidden = !n; sb.textContent = n ? String(n) : '';
    $('adRqNote').hidden = !n; $('adRqTxt').textContent = n + ' access request(s) waiting for approval.';
    $('rqCount').textContent = String(n); $('rqCount').className = 'chip' + (n ? ' warn' : '');
    if (lastPending >= 0 && n > lastPending && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try { new Notification('Lift Ride Test', { body: (n - lastPending) + ' new access request(s) waiting for approval', icon: 'icons/icon-192.png' }); } catch (e) { /* ignore */ }
    }
    lastPending = n;
  }
  function pollRequests() {
    if (!Backend.isAdmin()) return;
    Backend.me().then(function (o) { setBadge(o.pending || 0); if ((activeTab === 'admin' || activeTab === 'settings') && o.pending !== Number($('rqCount').dataset.shown || -1)) refreshUsers(); }).catch(function () { /* offline */ });
    if (!pollTimer) pollTimer = setInterval(function () { if (Backend.isAdmin()) pollRequests(); }, 120000);
  }
  $('rqAlerts').addEventListener('click', function () {
    if (typeof Notification === 'undefined') { $('rqAdMsg').textContent = 'This browser has no desktop notifications. You still get emails.'; return; }
    Notification.requestPermission().then(function (p) { $('rqAdMsg').textContent = p === 'granted' ? 'Desktop alerts on (while the app is open).' : 'Desktop alerts were not allowed. You still get emails.'; });
  });
  window.__refreshUsers = function () { refreshUsers(); };
  function refreshUsers() {
    if (!Backend.isAdmin()) return;
    Backend.users().then(function (o) {
      setBadge(o.pending || 0); $('rqCount').dataset.shown = String(o.pending || 0);
      // requests
      var rq = o.users.filter(function (u) { return u.status === 'pending'; }), rt = $('rqList'); rt.textContent = '';
      $('rqEmpty').hidden = rq.length > 0;
      rq.forEach(function (u) {
        var box = el('div', 'rq-item'), info = el('div', 'rq-info');
        info.appendChild(el('b', '', u.name + ' (' + u.username + ')'));
        info.appendChild(el('span', 'small', 'Section: ' + u.section + ' · ' + u.email));
        info.appendChild(el('span', 'muted small', 'Requested ' + fmtDate(u.created)));
        var ac = el('div', 'row-actions'), ap = el('button', 'btn small-btn primary', 'Approve'), rj = el('button', 'btn small-btn danger-o', 'Reject');
        ap.addEventListener('click', function () { ap.disabled = rj.disabled = true; Backend.approve(u.username).then(function () { $('rqAdMsg').textContent = u.name + ' approved ✓ (an email was sent to ' + u.email + ')'; refreshUsers(); refreshAdmin(); }).catch(function (e) { $('rqAdMsg').textContent = '⚠ ' + e.message; ap.disabled = rj.disabled = false; }); });
        rj.addEventListener('click', function () { ap.disabled = rj.disabled = true; Backend.reject(u.username).then(function () { $('rqAdMsg').textContent = u.name + ' rejected.'; refreshUsers(); }).catch(function (e) { $('rqAdMsg').textContent = '⚠ ' + e.message; ap.disabled = rj.disabled = false; }); });
        ac.appendChild(ap); ac.appendChild(rj); box.appendChild(info); box.appendChild(ac); rt.appendChild(box);
      });
      // users
      var tb = $('usTbl'); tb.textContent = '';
      var hr = el('tr'); ['ID', 'Name', 'Section', 'Email', 'Role', 'Status', ''].forEach(function (x) { hr.appendChild(el('th', '', x)); }); tb.appendChild(hr);
      o.users.filter(function (u) { return u.status !== 'pending'; }).forEach(function (u) {
        var tr = el('tr'); tr.appendChild(td(u.username)); tr.appendChild(td(u.name)); tr.appendChild(td(u.section)); tr.appendChild(td(u.email)); tr.appendChild(td(u.role));
        var sc = el('td'), map = { active: ['Active', 'ok'], disabled: ['Disabled', 'bad'], rejected: ['Rejected', 'bad'] }, st = map[u.status] || [u.status, ''];
        sc.appendChild(chip(st[0], st[1])); tr.appendChild(sc);
        var ac = el('td', 'row-actions');
        if (u.status === 'active' || u.status === 'disabled') {
          var pw = el('button', 'btn small-btn', 'Reset password'), tg = el('button', 'btn small-btn ' + (u.status === 'active' ? 'danger-o' : ''), u.status === 'active' ? 'Disable' : 'Enable');
          pw.addEventListener('click', function () {
            var np = window.prompt('New password for ' + u.username + ' (6+ characters):');
            if (np === null) return;
            Backend.setPassword(u.username, np).then(function () { $('usMsg').textContent = 'Password reset for ' + u.username + ' ✓'; }).catch(function (e) { $('usMsg').textContent = '⚠ ' + e.message; });
          });
          tg.addEventListener('click', function () { Backend.setActive(u.username, u.status !== 'active').then(refreshUsers).catch(function (e) { $('usMsg').textContent = '⚠ ' + e.message; }); });
          ac.appendChild(pw); ac.appendChild(tg);
        }
        tr.appendChild(ac); tb.appendChild(tr);
      });
    }).catch(function (e) { $('usMsg').textContent = '⚠ ' + e.message; });
  }
  $('usAdd').addEventListener('click', function () {
    Backend.addUser({ username: $('usUser').value, name: $('usName').value.trim(), section: $('usSection').value.trim(), email: $('usEmail').value.trim(), role: $('usRole').value, password: $('usPass').value }).then(function (o) {
      $('usMsg').textContent = 'User ' + o.username + ' added ✓ — give them the ID and password.'; ['usUser', 'usName', 'usPass', 'usSection', 'usEmail'].forEach(function (i) { $(i).value = ''; }); refreshUsers(); refreshAdmin();
    }).catch(function (e) { $('usMsg').textContent = '⚠ ' + e.message; });
  });


  /* ---- send from Results, reading file export / import ---- */
  function updateSendBtn() {
    var b = $('btnSend');
    if (!current || current.id === undefined || !Backend.signedIn() || !sendable({ meta: current.meta })) { b.hidden = true; return; }
    b.hidden = false;
    Store.get(current.id).then(function (x) {
      var c = (x && x.cloud) || {};
      b.disabled = c.state === 'done' || c.state === 'pending';
      b.textContent = c.state === 'done' ? '☁ Sent' : c.state === 'pending' ? '☁ Queued' : 'Send to admin';
    });
  }
  $('btnSend').addEventListener('click', function () {
    if (!current || current.id === undefined) return;
    $('btnSend').disabled = true; $('exportMsg').textContent = 'Sending…';
    sendRecord(current.id).then(function (m) { $('exportMsg').textContent = m; updateSendBtn(); });
  });
  $('btnRaw').addEventListener('click', function () {
    if (!current) return;
    var r = current.raw, pk = CloudLogic.packRaw({ t: r.t, ax: r.ax, ay: r.ay, az: r.az, pt: r.pt || [], p: r.p || [], snd: r.snd });
    var doc = { format: 'lift-ride-meter-reading', version: APP_VERSION, exported: new Date().toISOString(), meta: current.meta, raw: pk };
    saveFile(baseName() + '.lrm.json', 'application/json', JSON.stringify(doc)).then(function (m) { $('exportMsg').textContent = m; }).catch(function (e) { $('exportMsg').textContent = '⚠ ' + e.message; });
  });
  // v2.5.3: import many files / a folder / a Drive zip; records stay in History, so they open at once later
  $('btnImport').addEventListener('click', function () { $('fileImport').value = ''; $('fileImport').click(); });
  $('btnImportDir').addEventListener('click', function () { $('dirImport').value = ''; $('dirImport').click(); });
  function importFiles(files) {
    var msg = $('impMsg'), added = 0, dup = 0, bad = [], lastId = null, lastItem = null;
    if (!files || !files.length) return Promise.resolve();
    msg.textContent = 'Reading…';
    return Store.list().then(function (have) {
      var keys = {}; have.forEach(function (it) { if (it.meta && it.meta.srcKey) keys[it.meta.srcKey] = 1; });
      return LRImport.fromFiles(files, function (i, n, name) { msg.textContent = 'Reading ' + i + ' / ' + n + ': ' + name; }).then(function (list) {
        var ok = list.filter(function (x) { if (x.error) bad.push(x.name.split('/').pop() + ' (' + x.error + ')'); return x.doc; }), k = 0;
        return ok.reduce(function (p, x) {
          return p.then(function () {
            k++; var d = x.doc, key = LRImport.keyOf(d);
            if (keys[key]) { dup++; return; }
            var why = CloudLogic.validateUpload({ clientId: 'import-file', meta: d.meta, summary: {}, raw: d.raw });
            if (why) { bad.push(x.name.split('/').pop() + ' (' + why + ')'); return; }
            var raw = { t: Float64Array.from(d.raw.t), ax: Float32Array.from(d.raw.ax), ay: Float32Array.from(d.raw.ay), az: Float32Array.from(d.raw.az), pt: Float64Array.from(d.raw.pt || []), p: Float64Array.from(d.raw.p || []) };
            if (d.raw.snd) raw.snd = d.raw.snd;
            var meta = Object.assign({}, d.meta, { imported: x.name.split('/').pop(), srcKey: key }); if (d.user) meta.byUser = d.user;
            msg.textContent = 'Analysing ' + k + ' / ' + ok.length + '…';
            return runAnalysis(raw, meta, 'i' + (++cidSeq)).then(function (o) {
              return Store.add(meta, raw, summarize(o.res)).then(function (id) {
                keys[key] = 1; added++; lastId = id; lastItem = { id: id, meta: meta, raw: raw, res: o.res, src: o.src, cid: 'r' + id };
                return Store.setCloud(id, { state: 'imported' });
              });
            }).catch(function (e) { bad.push(x.name.split('/').pop() + ' (' + e.message + ')'); });
          });
        }, Promise.resolve());
      });
    }).then(function () {
      msg.textContent = 'Imported ' + added + ' record(s)' + (dup ? ', ' + dup + ' already in the list' : '') + (bad.length ? ', ' + bad.length + ' skipped: ' + bad.slice(0, 3).join('; ') + (bad.length > 3 ? ' …' : '') : '') + '.';
      renderHistory();
      if (added === 1 && files.length === 1 && lastItem) { current = lastItem; anaSeq++; renderResults(); showTab('results'); }
    }).catch(function (e) { msg.textContent = '⚠ ' + (e && e.message || e); });
  }
  $('fileImport').addEventListener('change', function () { importFiles(this.files); });
  $('dirImport').addEventListener('change', function () { importFiles(this.files); });
  window.__importFiles = importFiles;

  /* ---------------- start-up ---------------- */
  $('ver').textContent = 'v' + APP_VERSION + (window.LRM_BUILD && LRM_BUILD.build ? ' · build ' + LRM_BUILD.build : '');
  if (window.Updater) Updater.init($);
  fillForm(); fillSettings(); applyTheme(); syncTestType(); refreshLiftLists(); setRecUI('idle', ''); cloudUI(); syncFlush();
  refreshSensors().then(function () { setTimeout(drawLive, 50); });
  window.AppApi = { renderHistory: renderHistory, updateMeta: function (c) { if (c && c.id !== undefined) return Store.updateMeta(c.id, c.meta, c.res ? summarize(c.res) : undefined); }, reanalyze: reanalyze, onResult: function (f) { resultHooks.push(f); if (current) { try { f(current); } catch (e) { /* ignore */ } } }, S: S, save: save, showTab: showTab, saveFile: saveFile, effLimits: effLimits, liftObj: liftObj, analysisOpts: analysisOpts, el: el, chip: chip, table: table, fmtDate: fmtDate, safeName: safeName, mgDp: mgDp, kpi: kpi,
    getCurrent: function () { return current; }, getCmpSel: function () { return cmpSel.slice(); }, runAnalysis: runAnalysis, doorOpts: doorOpts, refreshLiftLists: refreshLiftLists, version: APP_VERSION };
  window.__LRM = { get current() { return current; }, get chartState() { return chartState; }, get compare() { return cmpLast; }, S: S, showTab: showTab, refreshSensors: refreshSensors, syncFlush: syncFlush, cloudUI: cloudUI };
})();
