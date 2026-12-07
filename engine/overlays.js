// SPDX-License-Identifier: MIT
/* JS-Video components — one module per family, installed by the barrel in components.js.
 *
 * Every installer receives (C, J, U): C is the component map, J the runtime API (clamp, lerp, ease,
 * rng, hash), U the shared helpers (font, alpha, pop, rrect, hexA, mix, onColor, roughLine, roughRect).
 * Coordinates are logical (e.g. 1920x1080) and every component is a pure function of S.lt (WS3-T2).
 */

export function installOverlays(C, J, U) {
  const { font, rr, hexA } = U;
  const { clamp } = J;
  // ---------- overlays ----------
  let chunkCache = null;
  function dispWords(words) { // 'd' = text to show; d === '' => the word extends the previous one (replaced block)
    const out = [];
    for (const w of words) { const d = w.d != null ? w.d : w.w; if (d === '' && out.length) out[out.length - 1].e = w.e; else if (d !== '') out.push({ w: d, s: w.s, e: w.e }); }
    return out;
  }
  function buildChunks(words, maxChars, gapS) {
    const out = []; let cur = null;
    for (const w of words) {
      const prev = cur && cur.words[cur.words.length - 1];
      const brk = !cur || w.s - prev.e > gapS || /[.?!;:]$/.test(prev.w) || cur.len + w.w.length + 1 > maxChars;
      if (brk) { cur = { words: [], len: 0, s: w.s, e: w.e }; out.push(cur); }
      cur.words.push(w); cur.len += w.w.length + 1; cur.e = w.e;
    }
    return out;
  }
  /** Karaoke captions from the words in words.json */
  C.captions = function (ctx, S, o = {}) {
    if (!S.words) return; const th = S.theme; const V = S.vertical;
    const maxChars = o.maxChars || (V ? 26 : 44); const key = maxChars + '|' + (o.gap || 0.55);
    if (!chunkCache || chunkCache.key !== key) chunkCache = { key, chunks: buildChunks(dispWords(S.words.words), maxChars, o.gap || 0.55) };
    const t = S.t; const hold = 0.35; const ch = chunkCache.chunks.find((c) => t >= c.s - 0.05 && t < c.e + hold); if (!ch) return;
    const a = clamp((t - ch.s + 0.05) / 0.12) * clamp((ch.e + hold - t) / 0.12);
    const size = o.size || (V ? 54 : 44); const y = o.y != null ? o.y : V ? S.H * 0.805 : S.H - 120;
    ctx.save(); ctx.font = font(th, size, 700); ctx.textBaseline = 'middle';
    const sp = ctx.measureText(' ').width; const ws = ch.words.map((w) => ctx.measureText(w.w).width); const tw = ws.reduce((x, y) => x + y, 0) + sp * (ws.length - 1);
    const padX = 30, h = size * 1.6; const x0 = (S.W - tw) / 2;
    ctx.globalAlpha *= a;
    if (o.bg !== false) { ctx.fillStyle = o.bg || th.captionBg || 'rgba(15,20,30,0.78)'; rr(ctx, x0 - padX, y - h / 2, tw + padX * 2, h, th.radius === 0 ? 0 : h / 2.4); ctx.fill(); }
    let x = x0;
    ch.words.forEach((w, i) => {
      const active = t >= w.s && t < w.e + 0.08; const said = t >= w.s;
      ctx.fillStyle = active ? (o.activeColor || th.captionActive || '#FFD54A') : said ? (o.color || '#FFFFFF') : (o.upcomingColor || 'rgba(255,255,255,0.72)');
      ctx.fillText(w.w, x, y + 2); x += ws[i] + sp;
    });
    ctx.restore();
  };

  C.progress = function (ctx, S, o = {}) {
    const th = S.theme; const h = o.h || 8; const y = o.top ? 0 : S.H - h;
    ctx.save(); ctx.fillStyle = hexA(th.ink, 0.08); ctx.fillRect(0, y, S.W, h); ctx.fillStyle = o.color || th.accent; ctx.fillRect(0, y, S.W * clamp(S.t / S.video.duration), h);
    if (o.chapters) { ctx.fillStyle = th.bg; for (const c of o.chapters) { const x = S.W * (J.resolveTime(c) / S.video.duration); ctx.fillRect(x - 2, y, 4, h); } }
    ctx.restore();
  };
}
