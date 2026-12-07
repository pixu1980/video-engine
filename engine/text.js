// SPDX-License-Identifier: MIT
/* JS-Video components — one module per family, installed by the barrel in components.js.
 *
 * Every installer receives (C, J, U): C is the component map, J the runtime API (clamp, lerp, ease,
 * rng, hash), U the shared helpers (font, alpha, pop, rrect, hexA, mix, onColor, roughLine, roughRect).
 * Coordinates are logical (e.g. 1920x1080) and every component is a pure function of S.lt (WS3-T2).
 */

export function installText(C, J, U) {
  const { font, alpha, popAt, rr, hexA, onColor } = U;
  const { clamp, lerp, ease } = J;
  function parseRich(text) {
    const out = []; let strong = false, mark = false;
    for (const p of String(text).split(/(\*\*|==)/)) {
      if (p === '**') { strong = !strong; continue; }
      if (p === '==') { mark = !mark; continue; }
      for (const s of p.split(/(\s+)/)) {
        if (!s) continue;
        if (/^\s+$/.test(s)) { out.push(s.includes('\n') ? { nl: true } : { sp: true }); continue; }
        out.push({ t: s, strong, mark });
      }
    }
    return out;
  }
  /** Compute the layout. Returns {lines:[{groups:[{pieces:[{t,strong,mark,x,w}],x,w}],w}], lineH, h, width} */
  C.layout = function (ctx, S, o) {
    const th = S.theme; const size = o.size || 48; const weight = o.weight || 500; const f = o.family || 'font';
    const fN = font(th, size, weight, f, o.italic), fB = font(th, size, Math.max(700, weight), f, o.italic);
    const maxW = o.w || S.W * 0.8; const lineH = size * (o.lh || 1.3);
    ctx.save(); ctx.font = fN; const spW = ctx.measureText(' ').width;
    const toks = parseRich(o.text); const groups = []; let g = null;
    for (const tk of toks) {
      if (tk.sp || tk.nl) { g = null; if (tk.nl) groups.push({ nl: true }); continue; }
      if (!g) { g = { pieces: [], w: 0 }; groups.push(g); }
      ctx.font = tk.strong ? fB : fN; const w = ctx.measureText(tk.t).width;
      g.pieces.push(Object.assign({}, tk, { x: g.w, w })); g.w += w;
    }
    ctx.restore();
    const lines = []; let line = { groups: [], w: 0 };
    for (const gr of groups) {
      if (gr.nl) { lines.push(line); line = { groups: [], w: 0 }; continue; }
      const add = (line.groups.length ? spW : 0) + gr.w;
      if (line.groups.length && line.w + add > maxW) { lines.push(line); line = { groups: [], w: 0 }; }
      gr.x = line.w + (line.groups.length ? spW : 0); line.w = gr.x + gr.w; line.groups.push(gr);
    }
    lines.push(line);
    const width = Math.max(...lines.map((l) => l.w));
    return { lines, lineH, h: lines.length * lineH, width, size, fN, fB, spW, maxW };
  };
  /** Draw rich text. mode: 'words' (word by word), 'fade', 'type', 'none'. y = top edge. */
  C.text = function (ctx, S, o) {
    const th = S.theme; const L = o.L || C.layout(ctx, S, o);
    const at = S.T(o.at || 0); const mode = o.mode || 'words'; const align = o.align || 'left';
    const color = o.color || th.ink; const strongColor = o.strongColor || th.accent;
    const nG = L.lines.reduce((a, l) => a + l.groups.length, 0);
    const dur = o.dur != null ? o.dur : Math.min(1.6, 0.06 * nG + 0.25); const step = nG > 1 ? dur / nG : 0;
    const nC = String(o.text).length; let gi = 0, ci = 0;
    ctx.save(); ctx.textBaseline = 'alphabetic';
    const blockA = mode === 'fade' ? ease.outCubic(clamp((S.lt - at) / 0.5)) : 1;
    L.lines.forEach((ln, li) => {
      const boxW = o.w || L.maxW;
      const ox = o.x + (align === 'center' ? (boxW - ln.w) / 2 : align === 'right' ? boxW - ln.w : 0);
      const baseY = o.y + li * L.lineH + L.size * 0.95;
      for (const g of ln.groups) {
        let a = 1, dy = 0;
        if (mode === 'words') { const p = clamp((S.lt - (at + gi * step)) / 0.3); a = ease.outCubic(p); dy = (1 - a) * L.size * 0.25; }
        else if (mode === 'fade') { a = blockA; dy = (1 - blockA) * 12; }
        gi++;
        for (const pc of g.pieces) {
          let txt = pc.t;
          if (mode === 'type') { const shown = Math.floor(clamp((S.lt - at) / Math.max(0.01, dur)) * nC) - ci; ci += pc.t.length + 1; if (shown <= 0) continue; txt = pc.t.slice(0, shown); }
          if (a <= 0) continue;
          const px = ox + g.x + pc.x;
          if (pc.mark) {
            const mp = mode === 'words' ? ease.inOutCubic(clamp((S.lt - (at + (gi - 1) * step) - 0.2) / 0.45)) : mode === 'none' ? 1 : ease.inOutCubic(clamp((S.lt - at - dur) / 0.5));
            if (mp > 0) {
              ctx.save(); ctx.globalAlpha *= a;
              if (th.markStyle === 'block') { // solid rotated block with a shadow (brutalist style)
                const bx = px - 8, by = baseY - L.size * 0.86, bw = (pc.w + 16) * mp, bh = L.size * 1.1;
                ctx.translate(bx + bw / 2, by + bh / 2); ctx.rotate(-0.017); ctx.translate(-(bx + bw / 2), -(by + bh / 2));
                ctx.fillStyle = th.ink; ctx.fillRect(bx + 3, by + 3, bw, bh); ctx.fillStyle = o.markColor || th.markFill || th.accent; ctx.fillRect(bx, by, bw, bh);
              } else { ctx.fillStyle = o.markColor || th.marker; ctx.fillRect(px - 4, baseY - L.size * 0.78, (pc.w + 8) * mp, L.size * 0.98); }
              ctx.restore();
            }
          }
          const markOn = pc.mark && th.markStyle === 'block';
          ctx.save(); ctx.globalAlpha *= a; ctx.font = pc.strong ? L.fB : L.fN; ctx.fillStyle = markOn ? (o.markInk || th.markInk || '#fff') : pc.strong ? strongColor : color;
          if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = 12; }
          ctx.fillText(txt, px, baseY + dy); ctx.restore();
        }
      }
    });
    ctx.restore();
    return { h: L.h, w: L.width, lines: L.lines.length, end: at + dur };
  };

  // ---------- teaching blocks ----------
  C.title = function (ctx, S, o) {
    const th = S.theme; const at = S.T(o.at || 0); const W = o.w || S.W * (S.vertical ? 0.86 : 0.78);
    const x = o.x != null ? o.x : (S.W - W) / 2; const size = o.size || (S.vertical ? 92 : 104);
    const Lt = C.layout(ctx, S, { text: o.title, size, weight: 700, family: 'fontTitle', w: W, lh: 1.12 });
    const Ls = o.subtitle ? C.layout(ctx, S, { text: o.subtitle, size: size * 0.4, weight: 400, w: W }) : null;
    const total = (o.kicker ? size * 0.75 : 0) + Lt.h + 40 + (Ls ? Ls.h : 0);
    let y = o.y != null ? o.y : (S.H - total) / 2;
    if (o.kicker) { alpha(ctx, S.pr(at, 0.5), () => { ctx.save(); ctx.font = font(th, size * 0.3, 700, th.kickerFont || 'font'); ctx.fillStyle = th.kickerColor || th.accent; ctx.textAlign = 'center'; ctx.letterSpacing = '6px'; ctx.fillText(o.kicker.toUpperCase(), x + W / 2, y + size * 0.3); ctx.restore(); }); y += size * 0.75; }
    C.text(ctx, S, { L: Lt, text: o.title, x, y, w: W, align: 'center', at: at + 0.15, mode: 'words' });
    y += Lt.h + 14;
    const lp = S.pr(at + 0.5, 0.7, 'inOutCubic'); ctx.save(); ctx.strokeStyle = th.accent2; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + W / 2 - 90 * lp, y); ctx.lineTo(x + W / 2 + 90 * lp, y); ctx.stroke(); ctx.restore();
    y += 26;
    if (Ls) C.text(ctx, S, { L: Ls, text: o.subtitle, x, y, w: W, align: 'center', at: at + 0.8, mode: 'fade', color: th.muted });
  };

  C.chapter = function (ctx, S, o) { // chapter separator
    const th = S.theme; const at = S.T(o.at || 0); const cx = S.W / 2, cy = S.H / 2 - (S.vertical ? 120 : 60);
    const a = S.pr(at, 0.55, 'outBack');
    popAt(ctx, cx, cy, clamp(a, 0, 1.3), () => { ctx.save(); ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(cx, cy, 90, 0, 6.28); ctx.fill(); if (th.border) { ctx.strokeStyle = th.ink; ctx.lineWidth = 3; ctx.stroke(); } ctx.fillStyle = onColor(th.accent, th); ctx.font = font(th, 92, 800, 'fontTitle'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(o.num), cx, cy + 4); ctx.restore(); });
    const W = S.W * 0.8; C.text(ctx, S, { text: o.title, x: (S.W - W) / 2, y: cy + 130, w: W, size: S.vertical ? 72 : 78, weight: 700, family: 'fontTitle', align: 'center', at: at + 0.35 });
    if (o.subtitle) C.text(ctx, S, { text: o.subtitle, x: (S.W - W) / 2, y: cy + 250, w: W, size: 38, align: 'center', color: th.muted, at: at + 0.8, mode: 'fade' });
  };

  /** Progressive bullet list. items: string | {text, at}. marker: 'num'|'dot'|'check'|'cross' */
  C.bullets = function (ctx, S, o) {
    const th = S.theme; const size = o.size || 46; const at0 = S.T(o.at || 0); const step = o.step || 0.9; const gap = o.gap || size * 0.7;
    const mW = size * 1.5; let y = o.y;
    o.items.forEach((it, i) => {
      const item = typeof it === 'string' ? { text: it } : it; const at = item.at != null ? S.T(item.at) : at0 + i * step;
      const L = C.layout(ctx, S, { text: item.text, size, w: o.w - mW, weight: o.weight || 500 });
      const a = ease.outBack(clamp((S.lt - at) / 0.45)); const cy = y + size * 0.62;
      if (a > 0) {
        const mk = item.marker || o.marker || 'num';
        popAt(ctx, o.x + size * 0.5, cy, clamp(a, 0, 1.2), () => {
          ctx.save();
          if (mk === 'num') { ctx.fillStyle = item.color || th.accent; ctx.beginPath(); ctx.arc(o.x + size * 0.5, cy, size * 0.5, 0, 6.28); ctx.fill(); if (th.border) { ctx.strokeStyle = th.ink; ctx.lineWidth = 2; ctx.stroke(); } ctx.fillStyle = onColor(item.color || th.accent, th); ctx.font = font(th, size * 0.55, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), o.x + size * 0.5, cy + 1); }
          else if (mk === 'dot') { ctx.fillStyle = item.color || th.accent; ctx.beginPath(); ctx.arc(o.x + size * 0.5, cy, size * 0.18, 0, 6.28); ctx.fill(); }
          else { ctx.restore(); C.icon(ctx, S, { name: mk, x: o.x + size * 0.5, y: cy, size: size * 0.9, p: 1, color: item.color || (mk === 'cross' ? th.bad : th.ok) }); ctx.save(); }
          ctx.restore();
        });
      }
      C.text(ctx, S, { L, text: item.text, x: o.x + mW, y, w: o.w - mW, at: at + 0.1, mode: o.mode || 'words', color: item.dim && S.lt > S.T(item.dim) ? th.muted : undefined });
      y += L.h + gap;
    });
    return { h: y - o.y - gap };
  };

  /** Legal quotation box: {ref:'Art. 97 Cost.', text, x, y, w, at, title?} */
  C.norm = function (ctx, S, o) {
    const th = S.theme; const at = S.T(o.at || 0); const size = o.size || (S.vertical ? 42 : 40); const pad = 44;
    const L = C.layout(ctx, S, { text: '«' + o.text + '»', size, w: o.w - pad * 2 - 14, weight: 400, family: 'fontTitle', italic: true, lh: 1.38 });
    const h = L.h + pad * 2 + 30 + (o.title ? size * 0.9 : 0); const p = S.pr(at, 0.6, 'outCubic'); if (p <= 0) return { h };
    const y = o.y + (1 - p) * 40;
    alpha(ctx, p, () => {
      C.panel(ctx, S, { x: o.x, y, w: o.w, h });
      ctx.save(); ctx.fillStyle = th.accent; rr(ctx, o.x, y, 14, h, th.radius ? 7 : 0); ctx.fill(); ctx.restore();
      C.badge(ctx, S, { text: o.ref, x: o.x + pad - 8, y: y - 26, at: at + 0.2, size: 30, fill: th.accent2 });
      let ty = y + pad + 14;
      if (o.title) { ctx.save(); ctx.font = font(th, size * 0.62, 700); ctx.fillStyle = th.muted; ctx.fillText(o.title.toUpperCase(), o.x + pad + 14, ty + size * 0.4); ctx.restore(); ty += size * 0.9; }
      C.text(ctx, S, { L, text: '«' + o.text + '»', x: o.x + pad + 14, y: ty, at: at + 0.45, mode: o.mode || 'words', dur: o.dur, color: th.cardInk });
    });
    return { h };
  };

  /** Callout / highlight box (e.g. "Exam trap") */
  C.callout = function (ctx, S, o) {
    const th = S.theme; const at = S.T(o.at || 0); const size = o.size || 40; const pad = 36; const icS = size * 1.6;
    const L = C.layout(ctx, S, { text: o.text, size, w: o.w - pad * 2 - icS - 24 });
    const h = Math.max(L.h, icS) + pad * 2 + (o.label ? size : 0); const p = S.pr(at, 0.5, 'outBack'); if (p <= 0) return { h };
    const col = o.color || (o.kind === 'warning' ? th.bad : o.kind === 'ok' ? th.ok : th.accent);
    popAt(ctx, o.x + o.w / 2, o.y + h / 2, clamp(lerp(0.85, 1, p), 0, 1.05), () => alpha(ctx, clamp(p), () => {
      C.panel(ctx, S, { x: o.x, y: o.y, w: o.w, h, fill: o.fill || hexA(col, 0.10), stroke: col, shadow: 'none', lineWidth: 3 });
      C.icon(ctx, S, { name: o.icon || (o.kind === 'warning' ? 'warning' : o.kind === 'ok' ? 'check' : 'bulb'), x: o.x + pad + icS / 2, y: o.y + pad + icS / 2 + (o.label ? size : 0), size: icS, color: col, at: at + 0.15 });
      let ty = o.y + pad;
      if (o.label) { ctx.save(); ctx.font = font(th, size * 0.7, 800); ctx.fillStyle = col; ctx.fillText(o.label.toUpperCase(), o.x + pad, ty + size * 0.6); ctx.restore(); ty += size; }
      C.text(ctx, S, { L, text: o.text, x: o.x + pad + icS + 24, y: ty, at: at + 0.3 });
    }));
    return { h };
  };
  // ---------- lower third and brand ----------
  C.lowerThird = function (ctx, S, o) {
    const th = S.theme; const at = S.T(o.at || 0); const end = o.until != null ? S.T(o.until) : at + (o.dur || 4);
    const p = ease.outCubic(clamp((S.lt - at) / 0.5)) * (1 - clamp((S.lt - end) / 0.4)); if (p <= 0) return;
    const size = o.size || 38; ctx.save(); ctx.font = font(th, size, 700); const w = Math.max(ctx.measureText(o.title).width, o.sub ? ctx.measureText(o.sub).width * 0.7 : 0) + 80; ctx.restore();
    const x = (o.x != null ? o.x : 80) - (1 - p) * (w + 100), y = o.y != null ? o.y : S.H - (S.vertical ? 520 : 260); const h = o.sub ? size * 2.6 : size * 1.8;
    alpha(ctx, clamp(p * 2), () => {
      C.panel(ctx, S, { x, y, w, h, radius: 10 }); ctx.save(); ctx.fillStyle = th.accent; ctx.fillRect(x, y, 10, h);
      ctx.fillStyle = th.cardInk; ctx.font = font(th, size, 700); ctx.fillText(o.title, x + 34, y + size * 1.2);
      if (o.sub) { ctx.fillStyle = th.muted; ctx.font = font(th, size * 0.7, 500); ctx.fillText(o.sub, x + 34, y + size * 2.1); } ctx.restore();
    });
  };

  /** Text logo/brand in a corner */
  C.brand = function (ctx, S, o) {
    const th = S.theme; ctx.save(); ctx.font = font(th, o.size || 26, 800); ctx.fillStyle = o.color || hexA(th.ink, 0.55); ctx.textAlign = 'right';
    ctx.fillText(o.text, S.W - (o.margin || 50), (o.top !== false ? (o.margin || 50) + 20 : S.H - (o.margin || 50))); ctx.restore();
  };
}
