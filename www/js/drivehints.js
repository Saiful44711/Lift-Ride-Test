/* drivehints.js — v2.3.0: turns a vibration finding into "which drive parameters to look at", using the user's OWN parameter list.
 * No parameter numbers are built in: they differ between drive models and firmware versions, so the app searches the names and notes of the list
 * the user imports (code + name [+ note]) for the words that belong to the finding.
 * Design & Developed by Md. Saiful Islam */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DriveHints = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var KW = {
    accel: ['s-curve', 's curve', 'acceleration', 'accel', 'jerk', 'speed loop', 'proportional', 'integral', 'gain', 'pre-torque', 'pretorque', 'torque compensation', 'start'],
    decel: ['deceleration', 'decel', 's-curve', 's curve', 'jerk', 'stop', 'brake', 'leveling', 'levelling', 'creep', 'speed loop', 'gain'],
    loop: ['speed loop', 'proportional', 'integral', 'gain', 'torque filter', 'torque limit', 'load'],
    carrier: ['carrier', 'pwm', 'switching', 'encoder', 'pole', 'current loop', 'torque filter'],
    start: ['start', 'brake', 'pre-torque', 'pretorque', 'torque compensation', 'zero speed', 'holding', 'load']
  };
  /* finding key (and, for phase findings, the title) -> keyword set; null = not a drive matter */
  function setFor(key, title) {
    title = String(title || '').toLowerCase();
    if (key === 'phase-z') return /deceleration/.test(title) ? KW.decel : KW.accel;
    if (key === 'bounce') return KW.loop;
    if (key === 'axis-z') return KW.carrier.concat(['speed loop']);
    if (key === 'part-drive' || key === 'part-ripple') return KW.carrier;
    if (key === 'local' && /start|stop/.test(title)) return KW.start;
    return null;
  }
  /* parse(text) -> [{c, n, d}]  one parameter per line: code, name, optional note; separated by tab, semicolon or comma */
  function parse(text) {
    var out = [], lines = String(text || '').replace(/^﻿/, '').split(/\r\n|\n|\r/);
    lines.forEach(function (l) {
      if (!l.trim()) return;
      var sep = l.indexOf('\t') >= 0 ? '\t' : l.indexOf(';') >= 0 ? ';' : ',';
      var p = l.split(sep).map(function (x) { return x.trim().replace(/^"|"$/g, ''); });
      if (p.length < 2 || !p[0] || !p[1]) return;
      if (/^(code|no\.?|parameter|param)$/i.test(p[0]) && /name|description/i.test(p[1])) return;   // header row
      out.push({ c: p[0].slice(0, 20), n: p[1].slice(0, 120), d: (p.slice(2).join(' ') || '').slice(0, 200) });
    });
    return out.slice(0, 4000);
  }
  /* lookup -> null (not a drive finding) | {relevant:true, list:[...] } */
  function lookup(key, title, params) {
    var kw = setFor(key, title); if (!kw) return null;
    var res = [];
    (params || []).forEach(function (p) {
      var hay = (p.n + ' ' + (p.d || '')).toLowerCase(), hits = 0;
      kw.forEach(function (k) { if (hay.indexOf(k) >= 0) hits++; });
      if (hits) res.push({ p: p, hits: hits });
    });
    res.sort(function (a, b) { return b.hits - a.hits; });
    return { relevant: true, have: (params || []).length > 0, list: res.slice(0, 6).map(function (x) { return x.p; }) };
  }
  return { parse: parse, lookup: lookup };
});
