/* charts.js — own canvas chart (no external library)
 * Design & Developed by Md. Saiful Islam */
(function (root) {
  'use strict';

  var LIGHT = { bg: '#ffffff', fg: '#14202b', axis: '#55677a', grid: '#e4e9ef', palette: ['#0b63c4', '#d9480f', '#2b8a3e', '#7048e8'], limit: '#c4302b' };

  function themeColors() {
    var cs = getComputedStyle(document.documentElement);
    function g(n, d) { var v = cs.getPropertyValue(n).trim(); return v || d; }
    return { bg: g('--card', '#fff'), fg: g('--fg', '#14202b'), axis: g('--axis', '#55677a'), grid: g('--grid', '#e4e9ef'),
      palette: [g('--c1', '#0b63c4'), g('--c2', '#d9480f'), g('--c3', '#2b8a3e'), g('--c4', '#7048e8')], limit: g('--danger', '#c4302b') };
  }

  function niceStep(range, count) {
    var raw = range / Math.max(1, count), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    var n = f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10;
    return n * p;
  }
  function fmt(v, step) {
    var dp = step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step)));
    return (Math.abs(v) < 1e-12 ? 0 : v).toFixed(dp);
  }

  /* cfg: {width,height,title,xlabel,ylabel,series:[{x,y,color,label,width,marker,dash}],hlines:[{y,label,color,dash}],
   *       vlines:[{x,label}], xlog, xmin,xmax,ymin,ymax, font, colors, symmetricY} */
  function draw(canvas, cfg) {
    var dpr = cfg.dpr || (root.devicePixelRatio || 1);
    var W = cfg.width || canvas.clientWidth || 600, H = cfg.height || canvas.clientHeight || 260;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var C = cfg.colors || themeColors(), F = cfg.font || 12;
    var fam = getComputedStyle(document.body).fontFamily || 'sans-serif';
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.font = F + 'px ' + fam; ctx.textBaseline = 'middle';

    // v2.5.4: L/R are only estimates here (used to wrap stats/legend); the real, equal left/right margins are set from the y tick labels below
    var L = F * 4.2, R = F * 4.2, T = cfg.title ? F * 2.6 : F * 1.2, B = F * 3.2;
    // v2.2.1: stats wrap onto a second line on narrow charts
    var statLines = [];
    if (cfg.stats) {
      ctx.font = (F * 0.95) + 'px ' + fam;
      var parts = String(cfg.stats).split(' · '), line = '', maxS = W - L - R;
      parts.forEach(function (pt) { var t2 = line ? line + ' · ' + pt : pt; if (line && ctx.measureText(t2).width > maxS) { statLines.push(line); line = pt; } else line = t2; });
      if (line) statLines.push(line);
      ctx.font = F + 'px ' + fam;
      T += F * 1.3 * statLines.length;
    }
    // legend wraps onto several rows on narrow screens
    var legend = [], legRows = 0;
    if (cfg.legendRow !== false && cfg.series.length > 1) {
      var cx = 0, maxW = W - L - R;
      cfg.series.forEach(function (se, si) {
        if (!se.label) return;
        var w = F * 1.5 + ctx.measureText(se.label).width + F * 1.2;
        if (cx + w > maxW && cx > 0) { legRows++; cx = 0; }
        legend.push({ se: se, si: si, x: cx, row: legRows }); cx += w;
      });
      legRows++;
      T += F * 1.5 * legRows;
    }
    var pw = W - L - R, ph = H - T - B;

    // ranges
    var xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity, i, s, k;
    var V = cfg.view || null; // {xmin, xmax} zoom window
    cfg.series.forEach(function (se) {
      for (k = 0; k < se.x.length; k++) {
        var xv = se.x[k], yv = se.y[k];
        if (V && (xv < V.xmin || xv > V.xmax)) { if (isFinite(xv)) { if (xv < xmin) xmin = xv; if (xv > xmax) xmax = xv; } continue; }
        if (yv === null || yv === undefined || !isFinite(yv) || !isFinite(xv) || (cfg.ylog && yv <= 0)) continue;
        if (xv < xmin) xmin = xv; if (xv > xmax) xmax = xv; if (yv < ymin) ymin = yv; if (yv > ymax) ymax = yv;
      }
    });
    (cfg.hlines || []).forEach(function (h) { if (cfg.ylog && h.y <= 0) return; if (h.y < ymin) ymin = h.y; if (h.y > ymax) ymax = h.y; });
    if (!isFinite(xmin)) { xmin = 0; xmax = 1; ymin = 0; ymax = 1; }
    if (cfg.xmin !== undefined) xmin = cfg.xmin; if (cfg.xmax !== undefined) xmax = cfg.xmax;
    if (V) { xmin = V.xmin; xmax = V.xmax; }
    if (cfg.ymin !== undefined) ymin = cfg.ymin; if (cfg.ymax !== undefined) ymax = cfg.ymax;
    if (cfg.yScale && isFinite(cfg.yScale.min) && isFinite(cfg.yScale.max) && cfg.yScale.max > cfg.yScale.min) { ymin = cfg.yScale.min; ymax = cfg.yScale.max; cfg = Object.assign({}, cfg, { ymin: ymin, ymax: ymax, symmetricY: false }); }
    if (cfg.symmetricY) { var m = Math.max(Math.abs(ymin), Math.abs(ymax)); ymin = -m; ymax = m; }
    if (cfg.ylog) { if (cfg.ymin === undefined) ymin = Math.max(1e-3, ymin) / 1.5; if (cfg.ymax === undefined) ymax = ymax * 1.5; if (ymax <= ymin) ymax = ymin * 10; }
    else {
      if (ymax - ymin < 1e-9) { ymax += 1; ymin -= 1; }
      if (cfg.ymin === undefined) ymin -= (ymax - ymin) * 0.06; if (cfg.ymax === undefined) ymax += (ymax - ymin) * 0.06;
    }
    if (cfg.xlog) { xmin = Math.max(xmin, 1e-3); }
    if (xmax - xmin < 1e-9) xmax = xmin + 1;

    // v2.5.4: left margin = widest y tick label (+ y-axis title); right margin = the same, so the plot sits in the middle of the card
    (function () {
      var labs = [], st;
      if (cfg.ylog) { for (var de2 = Math.floor(Math.log10(ymin)); de2 <= Math.ceil(Math.log10(ymax)); de2++) [1, 2, 5].forEach(function (mu) { var tv = mu * Math.pow(10, de2); if (tv >= ymin && tv <= ymax) labs.push(String(tv)); }); }
      else { st = niceStep(ymax - ymin, Math.max(3, Math.floor(ph / (F * 3.2)))); for (var v2 = Math.ceil(ymin / st) * st; v2 <= ymax + 1e-9; v2 += st) labs.push(fmt(v2, st)); }
      var mw = 0; labs.forEach(function (t) { mw = Math.max(mw, ctx.measureText(t).width); });
      var side = Math.ceil((cfg.ylabel ? F * 1.7 : F * 0.5) + mw + 8);
      L = side; R = cfg.centered === false ? F : side; pw = Math.max(40, W - L - R);
    })();

    function fx(v) { return cfg.xlog ? L + (Math.log10(v) - Math.log10(xmin)) / (Math.log10(xmax) - Math.log10(xmin)) * pw : L + (v - xmin) / (xmax - xmin) * pw; }
    function fy(v) { return cfg.ylog ? T + ph - (Math.log10(Math.max(v, 1e-9)) - Math.log10(ymin)) / (Math.log10(ymax) - Math.log10(ymin)) * ph : T + ph - (v - ymin) / (ymax - ymin) * ph; }

    // grid and axes
    ctx.lineWidth = 1; ctx.strokeStyle = C.grid; ctx.fillStyle = C.axis;
    ctx.textAlign = 'right';
    if (cfg.ylog) {
      for (var de = Math.floor(Math.log10(ymin)); de <= Math.ceil(Math.log10(ymax)); de++) {
        [1, 2, 5].forEach(function (mul) {
          var tv = mul * Math.pow(10, de);
          if (tv < ymin || tv > ymax) return;
          var yl = Math.round(fy(tv)) + 0.5;
          ctx.beginPath(); ctx.moveTo(L, yl); ctx.lineTo(L + pw, yl); ctx.stroke();
          ctx.fillText(String(tv), L - 6, yl);
        });
      }
    } else {
      var ystep = niceStep(ymax - ymin, Math.max(3, Math.floor(ph / (F * 3.2))));
      for (var yv2 = Math.ceil(ymin / ystep) * ystep; yv2 <= ymax + 1e-9; yv2 += ystep) {
        var yy = Math.round(fy(yv2)) + 0.5;
        ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + pw, yy); ctx.stroke();
        ctx.fillText(fmt(yv2, ystep), L - 6, yy);
      }
    }
    ctx.textAlign = 'center';
    if (cfg.xlog) {
      var ticks = [0.5, 1, 2, 5, 10, 20, 50, 100];
      ticks.forEach(function (tv) {
        if (tv < xmin * 0.999 || tv > xmax * 1.001) return;
        var xx = Math.round(fx(tv)) + 0.5;
        ctx.beginPath(); ctx.moveTo(xx, T); ctx.lineTo(xx, T + ph); ctx.stroke();
        ctx.fillText(String(tv), xx, T + ph + F * 1.2);
      });
    } else {
      var xstep = niceStep(xmax - xmin, Math.max(3, Math.floor(pw / (F * 6))));
      for (var xv2 = Math.ceil(xmin / xstep) * xstep; xv2 <= xmax + 1e-9; xv2 += xstep) {
        var xx2 = Math.round(fx(xv2)) + 0.5;
        ctx.beginPath(); ctx.moveTo(xx2, T); ctx.lineTo(xx2, T + ph); ctx.stroke();
        ctx.fillText(fmt(xv2, xstep), xx2, T + ph + F * 1.2);
      }
    }
    ctx.strokeStyle = C.axis; ctx.strokeRect(L + 0.5, T + 0.5, pw, ph);
    if (!cfg.ylog && ymin < 0 && ymax > 0) { ctx.strokeStyle = C.axis; ctx.globalAlpha = .5; var z = Math.round(fy(0)) + .5; ctx.beginPath(); ctx.moveTo(L, z); ctx.lineTo(L + pw, z); ctx.stroke(); ctx.globalAlpha = 1; }

    // title, axis labels
    ctx.fillStyle = C.fg; ctx.textAlign = 'center';
    var midX = L + pw / 2;
    if (cfg.title) { fitText(ctx, cfg.title, 'bold ', F * 1.1, fam, W - 8); ctx.fillText(cfg.title, midX, F * 1.3); ctx.font = F + 'px ' + fam; }
    if (statLines.length) { ctx.fillStyle = C.axis; statLines.forEach(function (ln, k) { fitText(ctx, ln, '', F * 0.95, fam, W - 8); ctx.fillText(ln, midX, F * (cfg.title ? 2.75 : 1.3) + k * F * 1.3); }); ctx.font = F + 'px ' + fam; }
    ctx.fillStyle = C.axis; ctx.textAlign = 'center';
    if (cfg.xlabel) ctx.fillText(cfg.xlabel, L + pw / 2, H - F * 0.9);
    if (cfg.ylabel) { ctx.save(); ctx.translate(F * 0.9, T + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(cfg.ylabel, 0, 0); ctx.restore(); }

    // lines clipped to the plot area
    ctx.save(); ctx.beginPath(); ctx.rect(L, T, pw, ph); ctx.clip();
    (cfg.vlines || []).forEach(function (v) {
      var xx3 = fx(v.x); ctx.strokeStyle = v.color || C.axis; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(xx3, T); ctx.lineTo(xx3, T + ph); ctx.stroke(); ctx.setLineDash([]);
    });
    (cfg.hlines || []).forEach(function (h) {
      if (cfg.ylog && h.y <= 0) return;
      ctx.strokeStyle = h.color || C.limit; ctx.lineWidth = 1.4; ctx.setLineDash(h.dash === false ? [] : [6, 4]);
      var y3 = fy(h.y); ctx.beginPath(); ctx.moveTo(L, y3); ctx.lineTo(L + pw, y3); ctx.stroke(); ctx.setLineDash([]);
    });
    // v2.5.4: a series with top:true is drawn last (Before dashed over After, so both stay visible where they overlap)
    cfg.series.map(function (se, si) { return [se, si]; }).sort(function (a, b) { return (a[0].top ? 1 : 0) - (b[0].top ? 1 : 0) || a[1] - b[1]; }).forEach(function (pr) {
      var se = pr[0], si = pr[1];
      var col = se.color || C.palette[(se.pi !== undefined ? se.pi : si) % C.palette.length];
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = se.width || 1.6; ctx.lineJoin = 'round';
      ctx.setLineDash(se.dash ? (Array.isArray(se.dash) ? se.dash : [6, 4]) : []);
      var n = se.x.length, k0 = 0, k1 = n;
      if (V && n > 2 && se.x[n - 1] > se.x[0]) { k0 = Math.max(0, lowerBound(se.x, xmin) - 1); k1 = Math.min(n, lowerBound(se.x, xmax) + 2); }
      var step = Math.max(1, Math.floor((k1 - k0) / (pw * 1.5))), started = false;
      ctx.beginPath();
      for (k = k0; k < k1; k += step) {
        var yv3 = se.y[k];
        if (yv3 === null || yv3 === undefined || !isFinite(yv3) || (cfg.ylog && yv3 <= 0) || (cfg.xlog && se.x[k] < xmin * 0.999)) { started = false; continue; }
        if (step > 1) { // keep block min/max so peaks are not lost
          var mn = yv3, mx = yv3, xk = se.x[k];
          for (var q = k; q < Math.min(k1, k + step); q++) { if (se.y[q] < mn) mn = se.y[q]; if (se.y[q] > mx) mx = se.y[q]; }
          var px = fx(xk);
          if (!started) { ctx.moveTo(px, fy(mn)); started = true; } else ctx.lineTo(px, fy(mn));
          ctx.lineTo(px, fy(mx));
        } else {
          var px2 = fx(se.x[k]), py2 = fy(yv3);
          if (!started) { ctx.moveTo(px2, py2); started = true; } else ctx.lineTo(px2, py2);
        }
      }
      if (se.line !== false) ctx.stroke(); ctx.setLineDash([]);
      // v2.5.3: stroke the same line again in red where it lies beyond the limit (cfg.over = { hi, lo })
      if (cfg.over && se.line !== false && !se.dash && typeof Path2D !== 'undefined') {
        var yh = fy(cfg.over.hi), yl = cfg.over.lo !== undefined ? fy(cfg.over.lo) : T + ph, pz = new Path2D();
        if (yh > T) pz.rect(L, T, pw, yh - T);
        if (yl < T + ph) pz.rect(L, yl, pw, T + ph - yl);
        ctx.save(); ctx.clip(pz); ctx.strokeStyle = C.limit; ctx.lineWidth = (se.width || 1.6) + 0.8; ctx.stroke(); ctx.restore();
      }
      if (se.marker) {
        for (k = k0; k < k1; k++) { var ym = se.y[k]; if (ym === null || !isFinite(ym) || (cfg.ylog && ym <= 0)) continue; ctx.beginPath(); ctx.arc(fx(se.x[k]), fy(ym), Math.max(2.5, F * 0.28), 0, 6.2832); ctx.fill(); }
      }
    });
    // v2.2.1 point markers (PMT style): '+' = max peak-to-peak, 'o' = jerk-zone max
    (cfg.points || []).forEach(function (pt) {
      if (!isFinite(pt.x) || !isFinite(pt.y) || pt.x < xmin || pt.x > xmax) return;
      var px = fx(pt.x), py = fy(Math.max(ymin, Math.min(ymax, pt.y))), r = Math.max(6, F * 0.6);
      ctx.strokeStyle = pt.color || C.fg; ctx.lineWidth = 1.6; ctx.setLineDash([]); ctx.beginPath();
      if (pt.shape === 'circle') ctx.arc(px, py, r, 0, 6.2832);
      else { ctx.moveTo(px - r, py); ctx.lineTo(px + r, py); ctx.moveTo(px, py - r); ctx.lineTo(px, py + r); }
      ctx.stroke();
    });
    ctx.restore();

    // limit-line labels (never on top of each other)
    ctx.font = (F * 0.9) + 'px ' + fam; ctx.textAlign = 'right';
    var usedY = [], boxes = [];
    (cfg.hlines || []).forEach(function (h) {
      if (!h.label || (cfg.ylog && h.y <= 0)) return; ctx.fillStyle = h.color || C.limit;
      var below = h.y < (ymin + ymax) / 2, yl = fy(h.y) + (below ? F * 0.8 : -F * 0.7);
      yl = Math.min(T + ph - F * 0.6, Math.max(T + F * 0.6, yl));
      if (usedY.some(function (u) { return Math.abs(u - yl) < F * 1.1; })) return;
      var tw = ctx.measureText(h.label).width;
      usedY.push(yl); ctx.fillStyle = C.bg; ctx.globalAlpha = 0.8; ctx.fillRect(L + pw - 6 - tw, yl - F * 0.55, tw + 4, F * 1.1); ctx.globalAlpha = 1;
      ctx.fillStyle = h.color || C.limit; ctx.fillText(h.label, L + pw - 4, yl); boxes.push({ x0: L + pw - 4 - tw, x1: L + pw - 4, y0: yl - F * 0.6, y1: yl + F * 0.6 });
    });
    // vertical-line labels: rows from the bottom of the plot, never on top of another label
    ctx.font = (F * 0.85) + 'px ' + fam; ctx.textAlign = 'left';
    (cfg.vlines || []).forEach(function (v) {
      if (!v.label || v.x < xmin || v.x > xmax) return;
      var xx = fx(v.x) + 3, tw2 = ctx.measureText(v.label).width;
      if (xx + tw2 > L + pw) xx = fx(v.x) - 3 - tw2;
      for (var row = 0; row < 4; row++) {
        var yc = T + ph - F * (0.75 + row * 1.05), bx = { x0: xx - 2, x1: xx + tw2 + 2, y0: yc - F * 0.5, y1: yc + F * 0.5 };
        if (boxes.some(function (o) { return bx.x0 < o.x1 && bx.x1 > o.x0 && bx.y0 < o.y1 && bx.y1 > o.y0; })) continue;
        boxes.push(bx); ctx.fillStyle = C.bg; ctx.globalAlpha = 0.75; ctx.fillRect(bx.x0, bx.y0, bx.x1 - bx.x0, bx.y1 - bx.y0); ctx.globalAlpha = 1;
        ctx.fillStyle = v.color || C.axis; ctx.fillText(v.label, xx, yc); break;
      }
    });
    ctx.font = F + 'px ' + fam;

    // cursor (shared read-out position)
    if (cfg.cursor && isFinite(cfg.cursor.x) && cfg.cursor.x >= xmin && cfg.cursor.x <= xmax) {
      var cx0 = fx(cfg.cursor.x);
      ctx.save(); ctx.strokeStyle = C.fg; ctx.globalAlpha = 0.75; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx0 + 0.5, T); ctx.lineTo(cx0 + 0.5, T + ph); ctx.stroke(); ctx.restore();
      cfg.series.forEach(function (se, si) {
        if (!se.x.length) return;
        var kk = nearest(se.x, cfg.cursor.x), yv4 = se.y[kk];
        if (yv4 === null || !isFinite(yv4) || yv4 < ymin || yv4 > ymax) return;
        ctx.fillStyle = se.color || C.palette[(se.pi !== undefined ? se.pi : si) % C.palette.length]; ctx.strokeStyle = C.bg; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(fx(se.x[kk]), fy(yv4), Math.max(3.5, F * 0.33), 0, 6.2832); ctx.fill(); ctx.stroke();
      });
    }

    // legend
    ctx.textAlign = 'left';
    var rowW = [];
    legend.forEach(function (it) { var w = it.x + F * 1.5 + ctx.measureText(it.se.label).width; rowW[it.row] = Math.max(rowW[it.row] || 0, w); });
    legend.forEach(function (it) {
      var col2 = it.se.color || C.palette[(it.se.pi !== undefined ? it.se.pi : it.si) % C.palette.length], lx = Math.max(4, L + (pw - rowW[it.row]) / 2) + it.x, ly = T - F * 0.9 - (legRows - 1 - it.row) * F * 1.5;
      if (it.se.dash) { ctx.strokeStyle = col2; ctx.lineWidth = Math.max(2, it.se.width || 2); ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + F * 1.2, ly); ctx.stroke(); ctx.setLineDash([]); }
      else { ctx.fillStyle = col2; ctx.fillRect(lx, ly - F * 0.35, F * 1.2, F * 0.7); }
      ctx.fillStyle = C.fg; ctx.fillText(it.se.label, lx + F * 1.5, ly);
    });
    var lay = { L: L, T: T, pw: pw, ph: ph, W: W, H: H, xmin: xmin, xmax: xmax, ymin: ymin, ymax: ymax, xlog: !!cfg.xlog, ylog: !!cfg.ylog,
      xAt: function (px) { var u = (px - L) / pw; return cfg.xlog ? Math.pow(10, Math.log10(xmin) + u * (Math.log10(xmax) - Math.log10(xmin))) : xmin + u * (xmax - xmin); },
      yAt: function (py) { var u = (T + ph - py) / ph; return cfg.ylog ? Math.pow(10, Math.log10(ymin) + u * (Math.log10(ymax) - Math.log10(ymin))) : ymin + u * (ymax - ymin); } };
    canvas.__lay = lay;
    return lay;
  }

  /* v2.4.0 heat map (spectrogram). cfg: {width,height,dpr,title,xlabel,ylabel, x:[column centres], y:[row centres, ascending], data: Float32Array (column c, row q at c*nR+q),
   *   vmax, gamma, xmin,xmax,ymin,ymax, lines:[{x:[],y:[],color,label,dash}], unit, font, colors} */
  var STOPS = [[0, [8, 6, 40]], [0.2, [60, 20, 110]], [0.42, [150, 40, 110]], [0.62, [225, 80, 60]], [0.82, [250, 170, 40]], [1, [252, 250, 190]]];
  function ramp(u) {
    u = Math.max(0, Math.min(1, u));
    for (var i = 1; i < STOPS.length; i++) if (u <= STOPS[i][0]) {
      var a = STOPS[i - 1], b = STOPS[i], f = (u - a[0]) / (b[0] - a[0]);
      return [a[1][0] + (b[1][0] - a[1][0]) * f, a[1][1] + (b[1][1] - a[1][1]) * f, a[1][2] + (b[1][2] - a[1][2]) * f];
    }
    return STOPS[STOPS.length - 1][1];
  }
  function heatmap(canvas, cfg) {
    var dpr = cfg.dpr || (root.devicePixelRatio || 1);
    var W = cfg.width || canvas.clientWidth || 600, H = cfg.height || canvas.clientHeight || 300;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var C = cfg.colors || themeColors(), F = cfg.font || 12, fam = (typeof document !== 'undefined' && document.body ? getComputedStyle(document.body).fontFamily : '') || 'sans-serif';
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); ctx.font = F + 'px ' + fam; ctx.textBaseline = 'middle';
    var nC = cfg.x.length, nR = cfg.y.length, L = F * 4.4, R = F * 4.6, T = cfg.title ? F * 2.6 : F * 1.2, B = F * 3.2;
    var legend = (cfg.lines || []).filter(function (l) { return l.label; });
    if (legend.length) T += F * 1.6;
    var pw = W - L - R, ph = H - T - B;
    var xmin = cfg.xmin !== undefined ? cfg.xmin : cfg.x[0], xmax = cfg.xmax !== undefined ? cfg.xmax : cfg.x[nC - 1];
    var ymin = cfg.ymin !== undefined ? cfg.ymin : cfg.y[0], ymax = cfg.ymax !== undefined ? cfg.ymax : cfg.y[nR - 1];
    var vmax = cfg.vmax || 1, gamma = cfg.gamma || 0.6;
    // one pixel per cell on a small canvas, then scaled up (smooth)
    var off = document.createElement('canvas'); off.width = nC; off.height = nR;
    var octx = off.getContext('2d'), img = octx.createImageData(nC, nR), d = img.data, c, q;
    for (c = 0; c < nC; c++) for (q = 0; q < nR; q++) {
      var col = ramp(Math.pow(Math.min(1, Math.max(0, cfg.data[c * nR + q] / vmax)), gamma)), px = ((nR - 1 - q) * nC + c) * 4;
      d[px] = col[0]; d[px + 1] = col[1]; d[px + 2] = col[2]; d[px + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    var dxc = nC > 1 ? (cfg.x[nC - 1] - cfg.x[0]) / (nC - 1) : 1, dyc = nR > 1 ? (cfg.y[nR - 1] - cfg.y[0]) / (nR - 1) : 1;
    function fx(v) { return L + (v - xmin) / (xmax - xmin) * pw; }
    function fy(v) { return T + ph - (v - ymin) / (ymax - ymin) * ph; }
    ctx.save(); ctx.beginPath(); ctx.rect(L, T, pw, ph); ctx.clip();
    ctx.fillStyle = '#080628'; ctx.fillRect(L, T, pw, ph);
    ctx.imageSmoothingEnabled = true;
    var x0 = fx(cfg.x[0] - dxc / 2), x1 = fx(cfg.x[nC - 1] + dxc / 2), y0 = fy(cfg.y[nR - 1] + dyc / 2), y1 = fy(cfg.y[0] - dyc / 2);
    ctx.drawImage(off, x0, y0, x1 - x0, y1 - y0);
    // expected part frequencies
    (cfg.lines || []).forEach(function (l) {
      ctx.strokeStyle = l.color || '#ffffff'; ctx.lineWidth = 1.6; ctx.setLineDash(l.dash || []); ctx.beginPath();
      var started = false;
      for (var i = 0; i < l.x.length; i++) { if (l.y[i] === null || !isFinite(l.y[i])) { started = false; continue; } var X = fx(l.x[i]), Y = fy(l.y[i]); if (!started) { ctx.moveTo(X, Y); started = true; } else ctx.lineTo(X, Y); }
      ctx.stroke(); ctx.setLineDash([]);
    });
    ctx.restore();
    // axes
    ctx.strokeStyle = C.axis; ctx.strokeRect(L + 0.5, T + 0.5, pw, ph);
    ctx.fillStyle = C.axis; ctx.textAlign = 'right';
    var ystep = niceStep(ymax - ymin, Math.max(3, Math.floor(ph / (F * 3.2))));
    for (var yv = Math.ceil(ymin / ystep) * ystep; yv <= ymax + 1e-9; yv += ystep) { var yy = Math.round(fy(yv)) + 0.5; ctx.fillText(fmt(yv, ystep), L - 6, yy); ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + 4, yy); ctx.stroke(); }
    ctx.textAlign = 'center';
    var xstep = niceStep(xmax - xmin, Math.max(3, Math.floor(pw / (F * 6))));
    for (var xv = Math.ceil(xmin / xstep) * xstep; xv <= xmax + 1e-9; xv += xstep) { var xx = Math.round(fx(xv)) + 0.5; ctx.fillText(fmt(xv, xstep), xx, T + ph + F * 1.2); ctx.beginPath(); ctx.moveTo(xx, T + ph); ctx.lineTo(xx, T + ph - 4); ctx.stroke(); }
    ctx.fillStyle = C.fg; ctx.textAlign = 'center';
    if (cfg.title) { fitText(ctx, cfg.title, 'bold ', F * 1.1, fam, W - 8); ctx.fillText(cfg.title, W / 2, F * 1.3); ctx.font = F + 'px ' + fam; }
    if (cfg.xlabel) { ctx.textAlign = 'center'; ctx.fillStyle = C.axis; ctx.fillText(cfg.xlabel, L + pw / 2, T + ph + F * 2.4); }
    if (cfg.ylabel) { ctx.save(); ctx.translate(F * 0.9, T + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillStyle = C.axis; ctx.fillText(cfg.ylabel, 0, 0); ctx.restore(); }
    // legend of the part lines
    var lx = L;
    ctx.textAlign = 'left';
    legend.forEach(function (l) { var ly = T - F * 0.9; ctx.strokeStyle = l.color || '#fff'; ctx.lineWidth = 2; ctx.setLineDash(l.dash || []); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + F * 1.6, ly); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = C.fg; ctx.fillText(l.label, lx + F * 2, ly); lx += F * 2.4 + ctx.measureText(l.label).width + F * 0.8; });
    // colour bar
    var bx = L + pw + F * 0.9, bw = F * 0.9, k;
    for (k = 0; k < ph; k++) { var col2 = ramp(1 - k / ph); ctx.fillStyle = 'rgb(' + Math.round(col2[0]) + ',' + Math.round(col2[1]) + ',' + Math.round(col2[2]) + ')'; ctx.fillRect(bx, T + k, bw, 1.5); }
    ctx.strokeStyle = C.axis; ctx.strokeRect(bx + 0.5, T + 0.5, bw, ph); ctx.fillStyle = C.axis; ctx.textAlign = 'left';
    [0, 0.5, 1].forEach(function (u) { var v = Math.pow(u, 1 / gamma) * vmax; ctx.fillText(v >= 10 ? v.toFixed(0) : v.toFixed(1), bx + bw + 4, T + ph - u * ph); });
    ctx.fillText(cfg.unit || 'mg', bx, T - F * 1.5);
    var lay = { L: L, T: T, pw: pw, ph: ph, W: W, H: H, xmin: xmin, xmax: xmax, ymin: ymin, ymax: ymax,
      xAt: function (px) { return xmin + (px - L) / pw * (xmax - xmin); }, yAt: function (py) { return ymin + (T + ph - py) / ph * (ymax - ymin); },
      valueAt: function (px, py) {
        var xv = xmin + (px - L) / pw * (xmax - xmin), yv = ymin + (T + ph - py) / ph * (ymax - ymin);
        var ci = Math.round((xv - cfg.x[0]) / dxc), ri = Math.round((yv - cfg.y[0]) / dyc);
        if (ci < 0 || ci >= nC || ri < 0 || ri >= nR) return null;
        return { t: cfg.x[ci], f: cfg.y[ri], v: cfg.data[ci * nR + ri] };
      } };
    canvas.__lay = lay; return lay;
  }
  // v2.5.4: shrink a title until it fits the canvas width (small phones)
  function fitText(ctx, txt, pre, size, fam, maxW) {
    var f = size; ctx.font = pre + f + 'px ' + fam;
    while (f > 8 && ctx.measureText(txt).width > maxW) { f -= 0.5; ctx.font = pre + f + 'px ' + fam; }
  }
  function lowerBound(a, v) { var lo = 0, hi = a.length; while (lo < hi) { var m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; }
  function nearest(a, v) { var k = lowerBound(a, v); if (k <= 0) return 0; if (k >= a.length) return a.length - 1; return (v - a[k - 1] <= a[k] - v) ? k - 1 : k; }

  // v2.5.4: Before / After line styles — two very different hues
  function baStyles(C) {
    C = C || themeColors();
    var h = String(C.bg).replace('#', ''), dark = false;
    if (/^[0-9a-f]{6}$/i.test(h)) { var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16); dark = (0.299 * r + 0.587 * g + 0.114 * b) < 128; }
    // v2.5.4b: both solid and thin (a dash breaks up a ragged spectrum line); the two hues alone keep them apart
    return { before: { label: 'Before', color: dark ? '#ffa31a' : '#e06c00', width: 1.3, top: true },
             after: { label: 'After', color: dark ? '#22d3ee' : '#0050c8', width: 1.5 } };
  }
  function baSeries(b, a, C) { var s = baStyles(C); return [Object.assign({ x: b.f || b.x, y: b.y }, s.before), Object.assign({ x: a.f || a.x, y: a.y }, s.after)]; }

  root.Charts = { draw: draw, baStyles: baStyles, baSeries: baSeries, heatmap: heatmap, LIGHT: LIGHT, themeColors: themeColors, nearest: nearest, lowerBound: lowerBound };
})(typeof self !== 'undefined' ? self : this);
