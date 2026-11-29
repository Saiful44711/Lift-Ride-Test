/* store.js — record storage (IndexedDB; memory fallback) and settings (localStorage)
 * Design & Developed by Md. Saiful Islam */
(function (root) {
  'use strict';
  var DB = 'liftmeter', ST = 'runs', RW = 'raws', db = null, mem = [], memId = 1, useMem = false, opening = null;

  function open() {
    if (opening) return opening;
    opening = new Promise(function (res) {
      try {
        var rq = indexedDB.open(DB, 2);
        rq.onupgradeneeded = function (ev) {
          var d = rq.result, tx = rq.transaction;
          if (!d.objectStoreNames.contains(ST)) d.createObjectStore(ST, { keyPath: 'id', autoIncrement: true });
          if (!d.objectStoreNames.contains(RW)) d.createObjectStore(RW);
          // v2.3.0: the heavy sensor arrays move to their own store, so the History list opens fast however many records exist
          if (ev.oldVersion >= 1) {
            var runs = tx.objectStore(ST), raws = tx.objectStore(RW), cur = runs.openCursor();
            cur.onsuccess = function () {
              var c = cur.result; if (!c) return;
              var r = c.value; if (r.raw) { raws.put(r.raw, r.id); delete r.raw; c.update(r); }
              c.continue();
            };
          }
        };
        rq.onsuccess = function () { db = rq.result; res(true); };
        rq.onerror = function () { useMem = true; res(false); };
        rq.onblocked = function () { useMem = true; res(false); };
      } catch (e) { useMem = true; res(false); }
    });
    return opening;
  }
  function req(mode, fn) {
    return open().then(function () {
      if (useMem) return null;
      return new Promise(function (res, rej) {
        var t = db.transaction(ST, mode), st = t.objectStore(ST), r = fn(st);
        t.oncomplete = function () { res(r && r.result !== undefined ? r.result : null); };
        t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }
  function pack(raw) {
    return { t: Float64Array.from(raw.t), ax: Float32Array.from(raw.ax), ay: Float32Array.from(raw.ay), az: Float32Array.from(raw.az),
      pt: Float64Array.from(raw.pt || []), p: Float64Array.from(raw.p || []) };
  }
  function unpack(r) { return { t: r.t, ax: r.ax, ay: r.ay, az: r.az, pt: r.pt, p: r.p }; }

  var Store = {
    add: function (meta, raw, summary) {
      var rec = { created: Date.now(), meta: meta, summary: summary }, packed = pack(raw);
      return open().then(function () {
        if (useMem) { rec.id = memId++; rec.raw = packed; mem.push(rec); return rec.id; }
        return new Promise(function (res, rej) {
          var t = db.transaction([ST, RW], 'readwrite'), q = t.objectStore(ST).add(rec);
          q.onsuccess = function () { t.objectStore(RW).put(packed, q.result); };
          t.oncomplete = function () { res(q.result); }; t.onerror = t.onabort = function () { rej(t.error); };
        });
      });
    },
    list: function () {
      return open().then(function () {
        if (useMem) return mem.slice().reverse().map(function (r) { return { id: r.id, created: r.created, meta: r.meta, summary: r.summary, cloud: r.cloud }; });
        return req('readonly', function (st) { return st.getAll(); }).then(function (all) {
          return (all || []).reverse().map(function (r) { return { id: r.id, created: r.created, meta: r.meta, summary: r.summary, cloud: r.cloud }; });
        });
      });
    },
    get: function (id) {
      return open().then(function () {
        if (useMem) { var r = mem.filter(function (x) { return x.id === id; })[0]; return r ? { id: r.id, created: r.created, cloud: r.cloud, meta: r.meta, raw: unpack(r.raw) } : null; }
        return new Promise(function (res, rej) {
          var t = db.transaction([ST, RW], 'readonly'), a = t.objectStore(ST).get(id), b = t.objectStore(RW).get(id);
          t.oncomplete = function () { var r = a.result; res(r && b.result ? { id: r.id, created: r.created, cloud: r.cloud, meta: r.meta, raw: unpack(b.result) } : null); };
          t.onerror = t.onabort = function () { rej(t.error); };
        });
      });
    },
    updateMeta: function (id, meta, summary) {
      return open().then(function () {
        if (useMem) { mem.forEach(function (r) { if (r.id === id) { r.meta = meta; r.summary = summary; } }); return; }
        return new Promise(function (res, rej) {
          var t = db.transaction(ST, 'readwrite'), st = t.objectStore(ST), g = st.get(id);
          g.onsuccess = function () { var r = g.result; if (r) { r.meta = meta; r.summary = summary; st.put(r); } };
          t.oncomplete = function () { res(); }; t.onerror = function () { rej(t.error); };
        });
      });
    },
    // cloud sync state per record: {state:'pending'|'done'|'error', cid, at, msg}
    setCloud: function (id, cloud) {
      return open().then(function () {
        if (useMem) { mem.forEach(function (r) { if (r.id === id) r.cloud = cloud; }); return; }
        return new Promise(function (res, rej) {
          var t = db.transaction(ST, 'readwrite'), st = t.objectStore(ST), g = st.get(id);
          g.onsuccess = function () { var r = g.result; if (r) { r.cloud = cloud; st.put(r); } };
          t.oncomplete = function () { res(); }; t.onerror = function () { rej(t.error); };
        });
      });
    },
    remove: function (id) {
      return open().then(function () {
        if (useMem) { mem = mem.filter(function (r) { return r.id !== id; }); return; }
        return new Promise(function (res, rej) { var t = db.transaction([ST, RW], 'readwrite'); t.objectStore(ST).delete(id); t.objectStore(RW).delete(id); t.oncomplete = function () { res(); }; t.onerror = t.onabort = function () { rej(t.error); }; });
      });
    },
    clear: function () {
      return open().then(function () {
        if (useMem) { mem = []; return; }
        return new Promise(function (res, rej) { var t = db.transaction([ST, RW], 'readwrite'); t.objectStore(ST).clear(); t.objectStore(RW).clear(); t.oncomplete = function () { res(); }; t.onerror = t.onabort = function () { rej(t.error); }; });
      });
    },

    /* v2.3.0: saved lifts (Building + Lift ID -> lift data) and the user's drive parameter list; small, kept in localStorage */
    loadProfiles: function () { try { return JSON.parse(localStorage.getItem('liftmeter.lifts') || '{}') || {}; } catch (e) { return {}; } },
    saveProfiles: function (p) { try { localStorage.setItem('liftmeter.lifts', JSON.stringify(p)); } catch (e) { /* ignore */ } },
    loadParams: function () { try { return JSON.parse(localStorage.getItem('liftmeter.params') || '[]') || []; } catch (e) { return []; } },
    saveParams: function (p) { try { localStorage.setItem('liftmeter.params', JSON.stringify(p)); } catch (e) { /* ignore */ } },

    loadSettings: function () { try { return JSON.parse(localStorage.getItem('liftmeter.settings') || 'null'); } catch (e) { return null; } },
    saveSettings: function (s) { try { localStorage.setItem('liftmeter.settings', JSON.stringify(s)); } catch (e) { /* ignore */ } }
  };
  root.Store = Store;
})(typeof self !== 'undefined' ? self : this);
