// SPDX-License-Identifier: MIT
/* JS-Video components — barrel (plan step WS3-T2).
 *
 * The component families live in one module each: text.js, shapes.js, diagrams.js, quiz.js,
 * overlays.js. This file owns the shared helpers and installs every family on one map.
 *
 *   import { createComponents } from './components.js';
 *   const C = createComponents(JSV);        // JSV is the runtime API object
 *   engine.C = C;                           // the page shim does this before boot()
 *
 * Helpers reach the families through U. They are also public on C, because scenes use them.
 */
import { installText } from './text.js';
import { installShapes } from './shapes.js';
import { installDiagrams } from './diagrams.js';
import { installQuiz } from './quiz.js';
import { installOverlays } from './overlays.js';

export function createComponents(J) {
  const { clamp, lerp, rng } = J;
  const C = {};

  // ---------- helpers ----------
  const fam = (th, f) => th[f || 'font'] || f;
  const font = (th, size, weight = 500, f = 'font', italic = false) => (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + fam(th, f);
  C.font = font;
  function alpha(ctx, a, fn) { if (a <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(a); fn(); ctx.restore(); }
  C.alpha = alpha;
  function popAt(ctx, cx, cy, s, fn) { ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy); fn(); ctx.restore(); }
  C.pop = popAt;
  function rr(ctx, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  C.rrect = rr;
  function hexA(hex, a) { if (!hex || hex[0] !== '#') return hex; const n = parseInt(hex.slice(1), 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function mix(h1, h2, p) { if (h1[0] !== '#' || h2[0] !== '#') return h1; const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16); const c = (s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, p)); return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')'; }
  C.hexA = hexA; C.mix = mix;
  /** readable text color on top of `fill` (theme ink or white) */
  function onColor(fill, th) {
    if (!fill || fill[0] !== '#') return '#fff';
    const n = parseInt(fill.slice(1), 16); const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    if (l <= 0.55) return '#fff';
    const ink = th && th.ink && th.ink[0] === '#' ? th.ink : '#111'; const li = parseInt(ink.slice(1), 16);
    const inkL = (0.299 * ((li >> 16) & 255) + 0.587 * ((li >> 8) & 255) + 0.114 * (li & 255)) / 255;
    return inkL < 0.4 ? ink : (th && th.darkInk) || '#0f172a';
  }
  C.onColor = onColor;

  // "hand-drawn" lines for rough themes (deterministic, optional boil)
  function roughLine(ctx, x1, y1, x2, y2, r, amp) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (let pass = 0; pass < 2; pass++) {
      const o1 = (r() - 0.5) * amp, o2 = (r() - 0.5) * amp, m = (r() - 0.5) * amp * 1.5;
      ctx.beginPath(); ctx.moveTo(x1 + nx * o1, y1 + ny * o1);
      ctx.quadraticCurveTo((x1 + x2) / 2 + nx * m, (y1 + y2) / 2 + ny * m, x2 + nx * o2, y2 + ny * o2); ctx.stroke();
    }
  }
  function roughRect(ctx, x, y, w, h, seed, amp = 3) { const r = rng(seed); roughLine(ctx, x, y, x + w, y, r, amp); roughLine(ctx, x + w, y, x + w, y + h, r, amp); roughLine(ctx, x + w, y + h, x, y + h, r, amp); roughLine(ctx, x, y + h, x, y, r, amp); }
  C.roughLine = roughLine; C.roughRect = roughRect;

  const U = { font, fam, alpha, popAt, pop: popAt, rr, hexA, mix, onColor, roughLine, roughRect };

  installText(C, J, U);
  installShapes(C, J, U);
  installDiagrams(C, J, U);
  installQuiz(C, J, U);
  installOverlays(C, J, U);
  return C;
}
