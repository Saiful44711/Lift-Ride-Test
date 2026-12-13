/* importer.test.js — v2.5.3 reading Drive files (.json.gz), zip of a Drive folder, phone export. Design & Developed by Md. Saiful Islam */
const I = require('../www/js/importer.js'), zlib = require('zlib'), { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!ok) fails++; };
const raw = { t: [0, 0.01, 0.02], ax: [0, 0, 0], ay: [0, 0, 0], az: [9.8, 9.8, 9.8] };
const rec = (id, lift) => JSON.stringify({ format: 'LiftRideTest-record', version: 1, id, user: 'rahim', meta: { building: 'Varendra', lift, date: '2026-12-13 13:23' }, summary: { dir: 'up' }, raw });
(async () => {
  let r = await I.fromBytes('a.json.gz', zlib.gzipSync(Buffer.from(rec('id-1', '25926'))));
  check('Drive .json.gz file', r[0].doc && r[0].doc.meta.lift === '25926' && r[0].doc.id === 'id-1');
  r = await I.fromBytes('b.lrm.json', Buffer.from(JSON.stringify({ format: 'lift-ride-meter-reading', meta: { lift: 'X' }, raw })));
  check('phone export .lrm.json', r[0].doc && r[0].doc.meta.lift === 'X');
  r = await I.fromBytes('old.json.gz', zlib.gzipSync(Buffer.from(JSON.stringify({ raw }))));
  check('old Drive file without details -> clear message', r[0].error && /organizeFiles/.test(r[0].error), r[0].error);
  r = await I.fromBytes('x.json', Buffer.from('{"hello":1}'));
  check('other JSON -> refused', !!r[0].error);
  // zip made like Google Drive: folders, deflated entries holding .json.gz
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lrz')); fs.mkdirSync(path.join(d, 'Varendra', '25926'), { recursive: true }); fs.mkdirSync(path.join(d, 'Varendra', '25923'), { recursive: true });
  fs.writeFileSync(path.join(d, 'Varendra', '25926', '2026-12-13_1323 UP rahim id-2.json.gz'), zlib.gzipSync(Buffer.from(rec('id-2', '25926'))));
  fs.writeFileSync(path.join(d, 'Varendra', '25923', '2026-12-13_1325 DOWN rahim id-3.json.gz'), zlib.gzipSync(Buffer.from(rec('id-3', '25923'))));
  fs.writeFileSync(path.join(d, 'Varendra', 'note.txt'), 'ignore me');
  const zp = path.join(d, 'drive.zip'); execFileSync('python3', ['-c', `import zipfile,os,sys\nz=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED)\nfor r,ds,fs in os.walk(sys.argv[2]):\n  for f in fs:\n    if f.endswith('.zip'): continue\n    p=os.path.join(r,f); z.write(p, os.path.relpath(p, sys.argv[2]))\nz.close()`, zp, d]);
  r = await I.fromBytes('drive.zip', fs.readFileSync(zp));
  check('Drive folder zip: both records found, txt ignored', r.length === 2 && r.every(x => x.doc) && r.map(x => x.doc.meta.lift).sort().join() === '25923,25926', r.map(x => x.name).join(' | '));
  check('key: same cloud record -> same key', I.keyOf(r[0].doc) === I.keyOf(r[0].doc) && I.keyOf(r[0].doc) !== I.keyOf(r[1].doc));
  console.log(fails ? fails + ' FAILED' : 'All importer tests passed'); process.exit(fails ? 1 : 0);
})();
