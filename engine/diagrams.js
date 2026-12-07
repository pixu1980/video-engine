// SPDX-License-Identifier: MIT
/* JS-Video components — one module per family, installed by the barrel in components.js.
 *
 * Every installer receives (C, J, U): C is the component map, J the runtime API (clamp, lerp, ease,
 * rng, hash), U the shared helpers (font, alpha, pop, rrect, hexA, mix, onColor, roughLine, roughRect).
 * Coordinates are logical (e.g. 1920x1080) and every component is a pure function of S.lt (WS3-T2).
 */

export function installDiagrams(C, J, U) {
  const { font, alpha, popAt, hexA, mix, onColor } = U;
  const { clamp, ease } = J;
  // ---------- diagrams ----------
  function nodeBox(ctx, S, n, size) {
    const maxW = n.w || (S.vertical ? 420 : 380);
    const L = C.layout(ctx, S, { text: n.label, size: n.size || size, weight: n.kind === 'root' ? 700 : 600, w: maxW - 40 });
    const w = n.w || Math.min(maxW, L.width + 56), h = L.h + 40; return { L, w, h, x: n.x - w / 2, y: n.y - h / 2 };
  }
  function edgePoint(b, tx, ty) { // point on the box edge towards (tx,ty)
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = tx - cx, dy = ty - cy; if (!dx && !dy) return { x: cx, y: cy };
    const s = Math.min(Math.abs((b.w / 2 + 6) / (dx || 1e-9)), Math.abs((b.h / 2 + 6) / (dy || 1e-9))); return { x: cx + dx * s, y: cy + dy * s };
  }
  /** Concept map: nodes [{id,label,x,y,at,kind:'root'|'node'|'leaf'|'ok'|'bad', w}], edges [{from,to,at,label,curve,dash}] (x,y = center) */
  C.map = function (ctx, S, o) {
    const th = S.theme; const size = o.size || (S.vertical ? 38 : 34); const at0 = S.T(o.at || 0);
    const B = {}; o.nodes.forEach((n, i) => { B[n.id] = Object.assign(nodeBox(ctx, S, n, size), { n, at: n.at != null ? S.T(n.at) : at0 + i * (o.step || 0.5) }); });
    for (const e of o.edges || []) {
      const a = B[e.from], b = B[e.to]; if (!a || !b) throw new Error('map: edge with unknown id ' + e.from + '->' + e.to);
      const eat = e.at != null ? S.T(e.at) : Math.max(a.at, b.at - 0.3);
      const p1 = edgePoint(a, b.n.x, b.n.y), p2 = edgePoint(b, a.n.x, a.n.y);
      C.arrow(ctx, S, { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, at: eat, d: 0.5, color: e.color || th.muted, width: 3.5, curve: e.curve || 0, dash: e.dash, head: e.head });
      if (e.label) alpha(ctx, S.pr(eat + 0.4, 0.4), () => { ctx.save(); ctx.font = font(th, size * 0.72, 600, 'font', true); ctx.fillStyle = th.muted; ctx.textAlign = 'center'; const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2; ctx.fillStyle = th.bg; const tw = ctx.measureText(e.label).width; ctx.fillRect(mx - tw / 2 - 8, my - size * 0.55, tw + 16, size * 0.9); ctx.fillStyle = th.muted; ctx.fillText(e.label, mx, my + size * 0.2); ctx.restore(); });
    }
    for (const id in B) {
      const b = B[id], n = b.n; const a = ease.outBack(clamp((S.lt - b.at) / 0.45)); if (a <= 0) continue;
      const kind = n.kind || 'node'; const fill = n.fill || (kind === 'root' ? th.accent : kind === 'ok' ? hexA(th.ok, 0.15) : kind === 'bad' ? hexA(th.bad, 0.12) : kind === 'leaf' ? th.bg2 : th.card);
      const ink = kind === 'root' ? onColor(fill, th) : th.cardInk; const hl = n.highlight != null && S.lt >= S.T(n.highlight);
      popAt(ctx, n.x, n.y, clamp(a, 0, 1.2) * (hl ? 1 + 0.04 * Math.sin(clamp((S.lt - S.T(n.highlight)) / 0.4) * Math.PI) : 1), () => {
        C.panel(ctx, S, { x: b.x, y: b.y, w: b.w, h: b.h, fill, stroke: hl ? th.accent2 : kind === 'ok' ? th.ok : kind === 'bad' ? th.bad : undefined, lineWidth: hl ? 5 : 2 });
        C.text(ctx, S, { L: b.L, text: n.label, x: b.x + 20, y: b.y + 20, w: b.w - 40, align: 'center', mode: 'none', color: ink, strongColor: kind === 'root' ? th.accent2 : th.accent });
      });
    }
    return B;
  };

  /** Procedure / phased process: steps [{label, sub, at}], x,y,w (h auto), dir 'h'|'v', active: time/cue from which the last one shown is highlighted */
  C.flow = function (ctx, S, o) {
    const th = S.theme; const dir = o.dir || (S.vertical ? 'v' : 'h'); const n = o.steps.length; const size = o.size || (S.vertical ? 44 : n > 4 ? 32 : 38);
    const gap = o.gap || (dir === 'h' ? 70 : 56); const at0 = S.T(o.at || 0);
    const bw = dir === 'h' ? (o.w - gap * (n - 1)) / n : o.w; const lay = o.steps.map((s) => C.layout(ctx, S, { text: s.label, size, weight: 700, w: bw - 40 }));
    const subL = o.steps.map((s) => (s.sub ? C.layout(ctx, S, { text: s.sub, size: Math.max(24, size * 0.75), w: bw - 40 }) : null));
    const bh = o.h || Math.max(...lay.map((l, i) => l.h + (subL[i] ? subL[i].h + 10 : 0))) + 90;
    const times = o.steps.map((s, i) => (s.at != null ? S.T(s.at) : at0 + i * (o.step || 0.8)));
    let lastShown = -1; times.forEach((t, i) => { if (S.lt >= t) lastShown = i; });
    o.steps.forEach((s, i) => {
      const x = dir === 'h' ? o.x + i * (bw + gap) : o.x, y = dir === 'h' ? o.y : o.y + i * (bh + gap);
      if (i > 0) { const px = dir === 'h' ? x - gap + 8 : x + bw / 2, py = dir === 'h' ? y + bh / 2 : y - gap + 8; C.arrow(ctx, S, { x1: px, y1: py, x2: dir === 'h' ? x - 10 : px, y2: dir === 'h' ? py : y - 10, at: times[i] - 0.35, d: 0.35, color: th.muted, width: 4, headSize: 16 }); }
      const a = ease.outBack(clamp((S.lt - times[i]) / 0.45)); if (a <= 0) return;
      const active = o.highlightLast !== false && i === lastShown; const done = o.highlightLast !== false && i < lastShown;
      popAt(ctx, x + bw / 2, y + bh / 2, clamp(a, 0, 1.2), () => {
        C.panel(ctx, S, { x, y, w: bw, h: bh, fill: active ? th.card : done ? th.bg2 : th.card, stroke: active ? th.accent : undefined, lineWidth: active ? 4 : 2 });
        C.badge(ctx, S, { text: s.num || String(i + 1), x: x + 18, y: y - 22, size: 26, at: -99, fill: active ? th.accent : th.muted });
        C.text(ctx, S, { L: lay[i], text: s.label, x: x + 20, y: y + 40, w: bw - 40, align: 'center', mode: 'none', color: th.cardInk });
        if (subL[i]) C.text(ctx, S, { L: subL[i], text: s.sub, x: x + 20, y: y + 50 + lay[i].h, w: bw - 40, align: 'center', mode: 'none', color: th.muted });
      });
    });
    return { h: dir === 'h' ? bh : n * bh + (n - 1) * gap, bw, bh };
  };

  /** Pyramid (e.g. hierarchy of sources). levels from the top: [{label, sub, at}] ; x = center, y = top, w = base, h = total height */
  C.pyramid = function (ctx, S, o) {
    const th = S.theme; const n = o.levels.length; const lh = o.h / n; const at0 = S.T(o.at || 0); const size = o.size || (S.vertical ? 34 : 34);
    o.levels.forEach((lv, i) => {
      const at = lv.at != null ? S.T(lv.at) : at0 + i * (o.step || 0.6); const a = ease.outCubic(clamp((S.lt - at) / 0.5)); if (a <= 0) return;
      const y = o.y + i * lh, wTop = o.w * (0.3 + 0.7 * i / n), wBot = o.w * (0.3 + 0.7 * (i + 1) / n); const g = 6;
      const col = lv.color || mix(th.accent, th.accent2, n > 1 ? i / (n - 1) : 0);
      alpha(ctx, a, () => {
        ctx.save(); ctx.translate(0, (1 - a) * -30);
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(o.x - wTop / 2, y + g); ctx.lineTo(o.x + wTop / 2, y + g); ctx.lineTo(o.x + wBot / 2, y + lh - g); ctx.lineTo(o.x - wBot / 2, y + lh - g); ctx.closePath(); ctx.fill();
        const hl = lv.highlight != null && S.lt >= S.T(lv.highlight); if (hl) { ctx.strokeStyle = th.ink; ctx.lineWidth = 5; ctx.stroke(); }
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const maxW = wTop * 0.86; let fs = size; ctx.font = font(th, fs, 700); // shrink the text until it fits the trapezoid
        while (fs > 16 && ctx.measureText(lv.label).width > maxW) { fs -= 1; ctx.font = font(th, fs, 700); }
        ctx.fillText(lv.label, o.x, y + lh / 2 - (lv.sub ? fs * 0.38 : 0));
        if (lv.sub) { let ss = Math.max(fs * 0.7, 20); ctx.font = font(th, ss, 500); while (ss > 14 && ctx.measureText(lv.sub).width > maxW) { ss -= 1; ctx.font = font(th, ss, 500); } ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillText(lv.sub, o.x, y + lh / 2 + fs * 0.55); }
        ctx.restore();
      });
    });
  };

  /** Timeline: events [{date, label, at}] horizontal (or vertical if S.vertical) */
  C.timeline = function (ctx, S, o) {
    const th = S.theme; const n = o.events.length; const at0 = S.T(o.at || 0); const size = o.size || 32; const vert = o.dir ? o.dir === 'v' : S.vertical;
    const times = o.events.map((e, i) => (e.at != null ? S.T(e.at) : at0 + 0.4 + i * (o.step || 0.8)));
    const lp = clamp((S.lt - at0) / Math.max(0.6, times[n - 1] - at0 + 0.3));
    ctx.save(); ctx.strokeStyle = th.muted; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
    if (vert) { ctx.moveTo(o.x, o.y); ctx.lineTo(o.x, o.y + o.h * lp); } else { ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + o.w * lp, o.y); } ctx.stroke(); ctx.restore();
    o.events.forEach((e, i) => {
      const f = n === 1 ? 0.5 : i / (n - 1); const px = vert ? o.x : o.x + o.w * (0.04 + 0.92 * f), py = vert ? o.y + o.h * (0.04 + 0.92 * f) : o.y;
      const a = ease.outBack(clamp((S.lt - times[i]) / 0.45)); if (a <= 0) return;
      popAt(ctx, px, py, clamp(a, 0, 1.3), () => { ctx.save(); ctx.fillStyle = e.color || th.accent; ctx.beginPath(); ctx.arc(px, py, 16, 0, 6.28); ctx.fill(); ctx.fillStyle = th.bg; ctx.beginPath(); ctx.arc(px, py, 6, 0, 6.28); ctx.fill(); ctx.restore(); });
      alpha(ctx, clamp(a), () => {
        ctx.save(); ctx.font = font(th, size * 1.05, 800, 'fontTitle'); ctx.fillStyle = e.color || th.accent;
        if (vert) { ctx.textAlign = 'left'; ctx.fillText(e.date, px + 40, py - 4); ctx.restore(); C.text(ctx, S, { text: e.label, x: px + 40, y: py + 6, w: o.labelW || S.W - px - 120, size: size * 0.85, mode: 'none' }); }
        else { ctx.textAlign = 'center'; const up = o.alternate !== false && i % 2 === 1; ctx.fillText(e.date, px, up ? py + 70 : py - 36); ctx.restore(); const w = o.labelW || Math.min(360, o.w / n + 40); C.text(ctx, S, { text: e.label, x: px - w / 2, y: up ? py - 46 - size * 1.3 * 2 : py + 40, w, size: size * 0.8, align: 'center', mode: 'none' }); }
      });
    });
  };
}
