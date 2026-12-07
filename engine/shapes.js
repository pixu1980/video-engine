// SPDX-License-Identifier: MIT
/* JS-Video components — one module per family, installed by the barrel in components.js.
 *
 * Every installer receives (C, J, U): C is the component map, J the runtime API (clamp, lerp, ease,
 * rng, hash), U the shared helpers (font, alpha, pop, rrect, hexA, mix, onColor, roughLine, roughRect).
 * Coordinates are logical (e.g. 1920x1080) and every component is a pure function of S.lt (WS3-T2).
 */

export function installShapes(C, J, U) {
  const { font, alpha, popAt, rr, hexA, onColor, roughRect } = U;
  const { clamp, lerp, rng } = J;
  C.panel = function (ctx, S, o) {
    if (o.rotate) { const { x, y, w, h } = o; ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate((o.rotate * Math.PI) / 180); ctx.translate(-(x + w / 2), -(y + h / 2)); C.panel(ctx, S, Object.assign({}, o, { rotate: 0 })); ctx.restore(); return; }
    const th = S.theme; const { x, y, w, h } = o; const R = o.radius != null ? o.radius : th.radius;
    const fill = o.fill || th.card; const stroke = o.stroke === undefined ? (th.rough || th.border ? th.ink : null) : o.stroke;
    const seed = J.hash('' + Math.round(x) + ',' + Math.round(y)) + (th.rough ? S.boil(6) : 0);
    ctx.save();
    switch (o.shadow || th.shadow) {
      case 'soft': ctx.shadowColor = 'rgba(20,30,50,0.14)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 10; break;
      case 'glow': ctx.shadowColor = hexA(o.glow || th.accent, 0.28); ctx.shadowBlur = 30; break;
      case 'paper': ctx.fillStyle = th.bg2; rr(ctx, x + 9, y + 11, w, h, R); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.10)'; rr(ctx, x + 12, y + 14, w, h, R); ctx.fill(); break;
      case 'misreg': ctx.fillStyle = hexA(o.misregColor || th.accent2, 0.85); rr(ctx, x + 8, y + 8, w, h, R); ctx.fill(); break;
      case 'deep': ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 10; break;
      case 'hard': { const so = o.shadowOffset != null ? o.shadowOffset : th.shadowOffset || 6; ctx.fillStyle = o.shadowColor || th.ink; rr(ctx, x + so, y + so, w, h, R); ctx.fill(); break; }
      case 'hatch': { ctx.save(); rr(ctx, x + 10, y + 10, w, h, R); ctx.clip(); ctx.strokeStyle = hexA(th.ink, 0.45); ctx.lineWidth = 1.5; for (let i = x - h; i < x + w + 10; i += 7) { ctx.beginPath(); ctx.moveTo(i, y + 10); ctx.lineTo(i + h, y + h + 10); ctx.stroke(); } ctx.restore(); break; }
    }
    ctx.fillStyle = fill; rr(ctx, x, y, w, h, R); ctx.fill();
    ctx.restore();
    if (stroke) {
      ctx.save(); ctx.strokeStyle = stroke; ctx.lineWidth = o.lineWidth || th.border || (th.rough ? 2.4 : 2);
      if (th.rough) roughRect(ctx, x, y, w, h, seed); else { rr(ctx, x, y, w, h, R); ctx.stroke(); }
      ctx.restore();
    }
  };

  // ---------- base elements ----------
  C.badge = function (ctx, S, o) {
    const th = S.theme; const size = o.size || 28; const a = S.pr(o.at || 0, 0.4, 'outBack');
    if (a <= 0) return { w: 0, h: 0 };
    ctx.save(); ctx.font = font(th, size, 700, o.family || (th.kickerFont && o.mono !== false ? th.kickerFont : 'font')); if (th.kickerFont) ctx.letterSpacing = '1px'; const tw = ctx.measureText(o.text).width;
    const padX = size * 0.6, h = size * 1.7, w = tw + padX * 2; const x = o.align === 'center' ? o.x - w / 2 : o.align === 'right' ? o.x - w : o.x, y = o.y;
    popAt(ctx, x + w / 2, y + h / 2, clamp(a, 0, 1.2), () => {
      const rad = o.radius != null ? o.radius : th.radius === 0 ? 0 : h / 2;
      if (o.rotate) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate((o.rotate * Math.PI) / 180); ctx.translate(-(x + w / 2), -(y + h / 2)); }
      if (th.border && o.border !== false) { ctx.fillStyle = th.ink; rr(ctx, x + 3, y + 3, w, h, rad); ctx.fill(); }
      ctx.fillStyle = o.fill || th.badgeFill || th.accent; rr(ctx, x, y, w, h, rad); ctx.fill();
      if (th.border && o.border !== false) { ctx.strokeStyle = th.ink; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.fillStyle = o.color || onColor(o.fill || th.badgeFill || th.accent, th); ctx.textBaseline = 'middle'; ctx.fillText(o.text, x + padX, y + h / 2 + 1);
    });
    ctx.restore(); return { w, h };
  };

  C.arrow = function (ctx, S, o) {
    const th = S.theme; const p = o.p != null ? o.p : S.pr(o.at || 0, o.d || 0.6, 'inOutCubic'); if (p <= 0) return;
    const { x1, y1, x2, y2 } = o; const cv = o.curve || 0;
    const mx = (x1 + x2) / 2 - (y2 - y1) * cv, my = (y1 + y2) / 2 + (x2 - x1) * cv;
    const q = (t) => ({ x: (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2, y: (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2 });
    ctx.save(); ctx.strokeStyle = o.color || th.ink; ctx.fillStyle = o.color || th.ink; ctx.lineWidth = o.width || 4; ctx.lineCap = 'round';
    if (o.dash) ctx.setLineDash(o.dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); const N = 40; for (let i = 1; i <= N * p; i++) { const pt = q(i / N); ctx.lineTo(pt.x, pt.y); } const end = q(p); ctx.lineTo(end.x, end.y); ctx.stroke();
    if (o.head !== false && p > 0.15) {
      const pre = q(Math.max(0, p - 0.02)); const ang = Math.atan2(end.y - pre.y, end.x - pre.x); const hs = (o.headSize || 18) * clamp((p - 0.15) / 0.2);
      ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(end.x, end.y); ctx.lineTo(end.x - hs * Math.cos(ang - 0.45), end.y - hs * Math.sin(ang - 0.45)); ctx.lineTo(end.x - hs * Math.cos(ang + 0.45), end.y - hs * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };

  C.marker = function (ctx, S, o) { // highlighter over an area
    const p = S.pr(o.at || 0, o.d || 0.5, 'inOutCubic'); if (p <= 0) return;
    ctx.save(); ctx.fillStyle = o.color || S.theme.marker; ctx.fillRect(o.x, o.y, o.w * p, o.h); ctx.restore();
  };
  C.underline = function (ctx, S, o) {
    const p = S.pr(o.at || 0, o.d || 0.5, 'inOutCubic'); if (p <= 0) return;
    ctx.save(); ctx.strokeStyle = o.color || S.theme.accent; ctx.lineWidth = o.width || 6; ctx.lineCap = 'round';
    ctx.beginPath(); const r = rng(J.hash('u' + o.x)); ctx.moveTo(o.x, o.y); ctx.quadraticCurveTo(o.x + o.w * p * 0.5, o.y + (r() - 0.3) * 8, o.x + o.w * p, o.y + (r() - 0.5) * 6); ctx.stroke(); ctx.restore();
  };

  C.counter = function (ctx, S, o) {
    const th = S.theme; const p = S.pr(o.at || 0, o.d || 1.2, 'outCubic'); if (p <= 0 && !o.always) return;
    const v = lerp(o.from || 0, o.to, p); const txt = (o.prefix || '') + (o.format ? o.format(v) : Math.round(v).toLocaleString(o.locale || S.locale || 'it-IT') /* 'it-IT' preserves pre-locale output: changing it is a golden migration */) + (o.suffix || '');
    ctx.save(); ctx.globalAlpha *= clamp(p * 3); ctx.font = font(th, o.size || 120, 800, o.family || 'fontTitle'); ctx.fillStyle = o.color || th.accent; ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, o.x, o.y); ctx.restore();
  };

  C.image = function (ctx, S, o) {
    const im = S.img[o.key]; if (!im) throw new Error('image not loaded: ' + o.key);
    const a = S.pr(o.at || 0, o.d || 0.6); if (a <= 0) return;
    const { x, y, w, h } = o; const ir = im.width / im.height;
    if (o.fit === 'cover') { const r = w / h; let sw = im.width, sh = im.height, sx = 0, sy = 0; if (ir > r) { sw = im.height * r; sx = (im.width - sw) / 2; } else { sh = im.width / r; sy = (im.height - sh) / 2; } alpha(ctx, a, () => ctx.drawImage(im, sx, sy, sw, sh, x, y + (1 - a) * 20, w, h)); }
    else { const r = w / h; let dw = w, dh = h; if (ir > r) dh = w / ir; else dw = h * ir; alpha(ctx, a, () => ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2 + (1 - a) * 20, dw, dh)); }
  };

  // ---------- simple vector icons ----------
  C.icon = function (ctx, S, o) {
    const th = S.theme; const a = o.p != null ? o.p : S.pr(o.at || 0, 0.45, 'outBack'); if (a <= 0) return;
    const s = o.size || 80, x = o.x, y = o.y; const col = o.color || th.ink;
    popAt(ctx, x, y, clamp(a, 0, 1.25), () => {
      ctx.save(); ctx.translate(x - s / 2, y - s / 2); ctx.scale(s / 100, s / 100);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = o.lw || 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const P = (pts, close) => { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); if (close) ctx.closePath(); };
      switch (o.name) {
        case 'check': P([[18, 52], [42, 76], [84, 26]]); ctx.stroke(); break;
        case 'cross': P([[24, 24], [76, 76]]); ctx.stroke(); P([[76, 24], [24, 76]]); ctx.stroke(); break;
        case 'warning': P([[50, 10], [92, 86], [8, 86]], true); ctx.stroke(); P([[50, 38], [50, 60]]); ctx.stroke(); ctx.beginPath(); ctx.arc(50, 73, 4, 0, 6.28); ctx.fill(); break;
        case 'doc': P([[22, 8], [62, 8], [80, 26], [80, 92], [22, 92]], true); ctx.stroke(); P([[62, 8], [62, 26], [80, 26]]); ctx.stroke(); [44, 60, 76].forEach((yy) => { P([[34, yy], [68, yy]]); ctx.stroke(); }); break;
        case 'scale': P([[50, 12], [50, 88]]); ctx.stroke(); P([[30, 88], [70, 88]]); ctx.stroke(); P([[14, 26], [86, 26]]); ctx.stroke(); P([[14, 26], [4, 54], [24, 54]], true); ctx.stroke(); P([[86, 26], [76, 54], [96, 54]], true); ctx.stroke(); break;
        case 'building': P([[10, 34], [50, 10], [90, 34]], true); ctx.stroke(); P([[12, 90], [88, 90]]); ctx.stroke(); [22, 40, 58, 76].forEach((xx) => { P([[xx, 42], [xx, 82]]); ctx.stroke(); }); break;
        case 'person': ctx.beginPath(); ctx.arc(50, 30, 16, 0, 6.28); ctx.stroke(); ctx.beginPath(); ctx.arc(50, 92, 34, Math.PI, 0); ctx.stroke(); break;
        case 'clock': ctx.beginPath(); ctx.arc(50, 50, 40, 0, 6.28); ctx.stroke(); P([[50, 24], [50, 50], [68, 62]]); ctx.stroke(); break;
        case 'book': P([[50, 22], [50, 86]]); ctx.stroke(); P([[50, 22], [12, 14], [12, 78], [50, 86], [88, 78], [88, 14]], true); ctx.stroke(); break;
        case 'bulb': ctx.beginPath(); ctx.arc(50, 40, 26, Math.PI * 0.8, Math.PI * 2.2); ctx.stroke(); P([[38, 64], [38, 76], [62, 76], [62, 64]]); ctx.stroke(); P([[42, 88], [58, 88]]); ctx.stroke(); break;
        case 'question': ctx.beginPath(); ctx.arc(50, 34, 20, Math.PI * 1.05, Math.PI * 2.4); ctx.stroke(); P([[50, 54], [50, 64]]); ctx.stroke(); ctx.beginPath(); ctx.arc(50, 80, 5, 0, 6.28); ctx.fill(); break;
        case 'gavel': P([[18, 86], [56, 48]]); ctx.stroke(); ctx.save(); ctx.translate(64, 38); ctx.rotate(-Math.PI / 4); ctx.strokeRect(-24, -12, 48, 24); ctx.restore(); P([[50, 92], [92, 92]]); ctx.stroke(); break;
        case 'calendar': ctx.strokeRect(12, 20, 76, 70); P([[12, 40], [88, 40]]); ctx.stroke(); P([[32, 10], [32, 28]]); ctx.stroke(); P([[68, 10], [68, 28]]); ctx.stroke(); break;
        default: ctx.beginPath(); ctx.arc(50, 50, 30, 0, 6.28); ctx.stroke();
      }
      ctx.restore();
    });
  };
}
