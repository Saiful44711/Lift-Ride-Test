/* analyze-worker.js — v2.3.0 / v2.4.0: runs the heavy analysis off the main thread so the screen never freezes.
 * Design & Developed by Md. Saiful Islam */
importScripts('core.js', 'source.js', 'door.js', 'research.js');
self.onmessage = function (e) {
  var d = e.data, out = { id: d.id };
  try {
    if (d.kind === 'door') out.door = self.LiftDoor.analyze(d.raw, d.opts);
    else if (d.kind === 'static') out.stat = self.LiftResearch.staticTest(d.raw, d.opts);
    else {
      var res = self.LiftCore.analyze(d.raw, d.opts);
      out.res = res;
      out.src = d.lift ? self.LiftSource.analyzeRun(res, d.lift, d.limits) : null;
      try { out.research = self.LiftResearch.compute(res, d.lift); } catch (e2) { out.research = null; }
    }
  } catch (err) { out.error = String(err && err.message || err); }
  self.postMessage(out);
};
