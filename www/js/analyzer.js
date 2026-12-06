/* analyzer.js — v2.3.0: analysis service for the app.
 *  - runs LiftCore.analyze (+ source finder) in a Web Worker; falls back to the main thread when a worker is not possible
 *    (file:// pages, very old WebView) so the app always works
 *  - keeps the last few results, so reopening a record or switching a view does not repeat the calculation
 *  - drops answers that are no longer wanted (the user changed a setting while a job was running)
 * Design & Developed by Md. Saiful Islam */
(function (root) {
  'use strict';
  var worker = null, workerState = 'new', jobs = {}, nextId = 1, cache = [], MAX = 6;
  var stats = { hits: 0, runs: 0, worker: false };

  function startWorker() {
    if (workerState !== 'new') return;
    workerState = 'trying';
    try {
      if (!root.Worker || root.location.protocol === 'file:') { workerState = 'off'; return; }
      worker = new Worker('js/analyze-worker.js');
      worker.onmessage = function (e) {
        var d = e.data, j = jobs[d.id]; if (!j) return; delete jobs[d.id]; workerState = 'on'; stats.worker = true;
        if (d.error) j.rej(new Error(d.error)); else j.res(d);
      };
      worker.onerror = function () {   // could not load or crashed: run every waiting job on the main thread
        workerState = 'off'; try { worker.terminate(); } catch (x) { /* ignore */ } worker = null;
        var waiting = jobs; jobs = {};
        Object.keys(waiting).forEach(function (k) { waiting[k].fallback(); });
      };
    } catch (e) { workerState = 'off'; worker = null; }
  }

  function localRun(msg) {
    if (msg.kind === 'door') return { door: root.LiftDoor.analyze(msg.raw, msg.opts) };
    if (msg.kind === 'static') return { stat: root.LiftResearch.staticTest(msg.raw, msg.opts) };
    var res = root.LiftCore.analyze(msg.raw, msg.opts);
    var rs = null; try { rs = root.LiftResearch ? root.LiftResearch.compute(res, msg.lift) : null; } catch (e) { rs = null; }
    return { res: res, src: msg.lift && root.LiftSource ? root.LiftSource.analyzeRun(res, msg.lift, msg.limits) : null, research: rs };
  }
  function run(msg) {
    startWorker();
    return new Promise(function (res, rej) {
      function fallback() { setTimeout(function () { try { res(localRun(msg)); } catch (e) { rej(e); } }, 0); }
      if (!worker) return fallback();
      var id = nextId++; msg.id = id; jobs[id] = { res: res, rej: rej, fallback: fallback };
      try { worker.postMessage(msg); } catch (e) { delete jobs[id]; fallback(); }
    });
  }
  function keyOf(cid, parts) { return cid + '|' + JSON.stringify(parts); }
  function remember(k, v) { cache.unshift({ k: k, v: v }); if (cache.length > MAX) cache.length = MAX; }
  function recall(k) { for (var i = 0; i < cache.length; i++) if (cache[i].k === k) { var h = cache.splice(i, 1)[0]; cache.unshift(h); return h.v; } return null; }

  /* analyze(raw, opts, {cid, lift, limits}) -> Promise<{res, src}>. cid names the record ("r12", "c-abc"); without it nothing is cached. */
  function analyze(raw, opts, extra) {
    extra = extra || {};
    var k = extra.cid ? keyOf(extra.cid, [opts, extra.lift || null, extra.limits || null]) : null;
    if (k) { var hit = recall(k); if (hit) { stats.hits++; return Promise.resolve(hit); } }
    stats.runs++;
    return run({ kind: 'ride', raw: raw, opts: opts, lift: extra.lift || null, limits: extra.limits || null }).then(function (o) {
      if (o.res) o.res.research = o.research || null;
      var v = { res: o.res, src: o.src || null }; if (k) remember(k, v); return v;
    });
  }
  function stat(raw, opts) { return run({ kind: 'static', raw: raw, opts: opts }).then(function (o) { return o.stat; }); }
  function door(raw, opts) { return run({ kind: 'door', raw: raw, opts: opts }).then(function (o) { return o.door; }); }
  function forget(cid) { cache = cache.filter(function (c) { return c.k.indexOf(cid + '|') !== 0; }); }

  root.Analyzer = { analyze: analyze, door: door, stat: stat, forget: forget, stats: stats, _reset: function () { cache = []; } };
})(typeof self !== 'undefined' ? self : this);
