/* importer.js — v2.5.3: read Lift Ride Test record files on a PC (no cloud round trip).
 * Accepts: .lrm.json (export from a phone), .json / .json.gz (Google Drive record files, v2.5.3 and older),
 *          .zip (a Drive folder downloaded as zip; may hold .json.gz files and sub-folders).
 * Output: [{ name, doc }] where doc = { meta, raw, summary?, user?, id? } (raw packed as plain arrays).
 * Design & Developed by Md. Saiful Islam */
(function (root) {
  'use strict';

  function u8(buf) { return buf instanceof Uint8Array ? buf : new Uint8Array(buf); }
  function streamToU8(readable) { return new Response(readable).arrayBuffer().then(u8); }
  function inflate(bytes, format) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('This browser cannot open compressed files. Use Chrome or Edge.'));
    return streamToU8(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)));
  }
  function isGzip(b) { return b.length > 2 && b[0] === 0x1f && b[1] === 0x8b; }
  function isZip(b) { return b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04; }
  var dec = new TextDecoder('utf-8');

  /* minimal zip reader: stored (0) and deflate (8) entries, no zip64 */
  function readZip(b) {
    var dv = new DataView(b.buffer, b.byteOffset, b.byteLength), eocd = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return Promise.reject(new Error('The zip file is damaged.'));
    var n = dv.getUint16(eocd + 10, true), p = dv.getUint32(eocd + 16, true), out = [];
    for (var k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      var name = dec.decode(b.subarray(p + 46, p + 46 + nl));
      var start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      if (!/\/$/.test(name)) out.push({ name: name, method: method, data: b.subarray(start, start + csize) });
      p += 46 + nl + xl + cl;
    }
    return Promise.all(out.map(function (e) {
      if (e.method === 0) return Promise.resolve({ name: e.name, bytes: e.data });
      if (e.method === 8) return inflate(e.data, 'deflate-raw').then(function (d) { return { name: e.name, bytes: d }; });
      return Promise.resolve({ name: e.name, bytes: null });
    }));
  }

  function toDoc(text) {
    var d = JSON.parse(text);
    if (d && d.format === 'lift-ride-meter-reading' && d.raw && d.meta) return { meta: d.meta, raw: d.raw };
    if (d && d.format === 'LiftRideTest-record' && d.raw) return { meta: d.meta || {}, raw: d.raw, summary: d.summary, user: d.user, id: d.id };
    if (d && d.raw && d.raw.t && !d.meta) throw new Error('old Drive file without project details (run organizeFiles in Apps Script once, then download again)');
    throw new Error('not a Lift Ride Test file');
  }

  /* bytes of one file -> list of { name, doc } or { name, error } */
  function fromBytes(name, bytes) {
    bytes = u8(bytes);
    if (isZip(bytes)) return readZip(bytes).then(function (list) {
      return Promise.all(list.filter(function (e) { return e.bytes && /\.(json|gz|lrm)$/i.test(e.name); }).map(function (e) { return fromBytes(e.name, e.bytes); }))
        .then(function (parts) { return [].concat.apply([], parts); });
    });
    var p = isGzip(bytes) ? inflate(bytes, 'gzip') : Promise.resolve(bytes);
    return p.then(function (b) {
      try { return [{ name: name, doc: toDoc(dec.decode(b)) }]; } catch (e) { return [{ name: name, error: e.message }]; }
    }, function (e) { return [{ name: name, error: e.message }]; });
  }
  function fromFiles(files, onProgress) {
    var list = Array.prototype.slice.call(files).filter(function (f) { return /\.(json|gz|lrm|zip)$/i.test(f.name); }), out = [], i = 0;
    return list.reduce(function (p, f) {
      return p.then(function () {
        if (onProgress) onProgress(++i, list.length, f.name);
        return f.arrayBuffer().then(function (ab) { return fromBytes(f.webkitRelativePath || f.name, ab); }).then(function (r) { out = out.concat(r); });
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  /* a stable key so the same record is not imported twice */
  function keyOf(doc) {
    if (doc.id) return 'cloud:' + doc.id;
    var m = doc.meta || {}, r = doc.raw || {};
    return 'file:' + [m.date, m.building, m.lift, m.from, m.to, (r.t || []).length, r.az && r.az[100]].join('|');
  }

  root.LRImport = { fromBytes: fromBytes, fromFiles: fromFiles, keyOf: keyOf, _readZip: readZip };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LRImport;
})(typeof self !== 'undefined' ? self : this);
