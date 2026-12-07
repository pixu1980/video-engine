// SPDX-License-Identifier: MIT
/* JS-Video components — one module per family, installed by the barrel in components.js.
 *
 * Every installer receives (C, J, U): C is the component map, J the runtime API (clamp, lerp, ease,
 * rng, hash), U the shared helpers (font, alpha, pop, rrect, hexA, mix, onColor, roughLine, roughRect).
 * Coordinates are logical (e.g. 1920x1080) and every component is a pure function of S.lt (WS3-T2).
 */

export function installQuiz(C, J, U) {
  const { font, alpha, popAt, mix, onColor } = U;
  const { clamp, lerp, ease } = J;
  // ---------- quiz ----------
  /** {question, options:[...], correct: index, at, step, countdown: seconds, countdownAt, revealAt, explanation, ref, label:'Question 1/10'} */
  C.quiz = function (ctx, S, o) {
    const th = S.theme; const V = S.vertical; const at = S.T(o.at || 0); const step = o.step || 0.35; const nOpt = o.options.length;
    const optsAt = at + 0.8; let cdLen = o.countdown != null ? o.countdown : 5;
    let cdAt = o.countdownAt != null ? S.T(o.countdownAt) : (o.optionsAt ? S.T(o.optionsAt[nOpt - 1]) + 1 : optsAt + nOpt * step + 0.3);
    const revealAt = o.revealAt != null ? S.T(o.revealAt) : cdAt + cdLen;
    if (o.revealAt != null && o.countdownAt == null && o.countdown == null) cdLen = Math.max(1, revealAt - cdAt); // countdown = la pausa nell'audio
    else if (o.revealAt != null && o.countdownAt == null) cdAt = revealAt - cdLen;
    const M = V ? 70 : 140; const W = S.W - M * 2; let y = o.y != null ? o.y : V ? 230 : 110;
    if (o.label) { C.badge(ctx, S, { text: o.label, x: M, y, at, size: V ? 34 : 28 }); y += V ? 100 : 80; }
    const qs = o.qSize || (V ? 56 : 54);
    const Lq = C.layout(ctx, S, { text: o.question, size: qs, weight: 700, family: 'fontTitle', w: W - (V ? 0 : 200), lh: 1.18 });
    C.text(ctx, S, { L: Lq, text: o.question, x: M, y, at: at + 0.1 });
    // countdown
    const cdX = S.W - M - (V ? 60 : 80), cdY = V ? y - 60 : y + 70, R = V ? 56 : 62; // vertical: top right, next to the label
    if (cdLen > 0 && S.lt >= cdAt - 0.3 && S.lt < revealAt + 0.6) {
      const a = clamp((S.lt - cdAt + 0.3) / 0.3) * (1 - clamp((S.lt - revealAt) / 0.6)); const rem = clamp((revealAt - S.lt) / cdLen);
      alpha(ctx, a, () => { ctx.save(); ctx.lineWidth = 12; ctx.strokeStyle = th.bg2; ctx.beginPath(); ctx.arc(cdX, cdY, R, 0, 6.28); ctx.stroke(); ctx.strokeStyle = rem < 0.25 ? th.bad : th.accent; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cdX, cdY, R, -Math.PI / 2, -Math.PI / 2 + 6.283 * rem); ctx.stroke(); ctx.fillStyle = th.ink; ctx.font = font(th, R * 0.95, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.max(0, Math.ceil(revealAt - S.lt))), cdX, cdY + 3); ctx.restore(); });
    }
    y += Lq.h + (V ? 50 : 60);
    // options
    const cols = V ? 1 : nOpt === 4 ? 2 : 1; const gx = 36, gy = V ? 22 : 30; const ow = cols === 2 ? (W - gx) / 2 : W; const os = o.optSize || (V ? 44 : 38);
    const Ls = o.options.map((t) => C.layout(ctx, S, { text: t, size: os, w: ow - 150 }));
    const oh = Math.max(...Ls.map((l) => l.h)) + (V ? 44 : 56); const revealed = S.lt >= revealAt; const rp = ease.outCubic(clamp((S.lt - revealAt) / 0.5));
    o.options.forEach((t, i) => {
      const r = Math.floor(i / cols), c = i % cols; const x = M + c * (ow + gx), yy = y + r * (oh + gy);
      const oat = o.optionsAt ? S.T(o.optionsAt[i]) : optsAt + i * step; const a = ease.outBack(clamp((S.lt - oat) / 0.45)); if (a <= 0) return;
      const isC = i === o.correct; const dim = revealed && !isC ? lerp(1, 0.38, rp) : 1;
      alpha(ctx, dim, () => popAt(ctx, x + ow / 2, yy + oh / 2, clamp(a, 0, 1.15) * (isC && revealed ? 1 + 0.05 * Math.sin(rp * Math.PI) : 1), () => {
        C.panel(ctx, S, { x, y: yy, w: ow, h: oh, fill: isC && revealed ? mix(th.card[0] === '#' ? th.card : '#ffffff', th.ok, 0.22 * rp) : th.card, stroke: isC && revealed ? th.ok : undefined, lineWidth: isC && revealed ? 5 : 2 });
        ctx.save(); const lx = x + 50, ly = yy + oh / 2; const lf = isC && revealed ? th.ok : th.badgeFill || th.accent; ctx.fillStyle = lf; ctx.beginPath(); ctx.arc(lx, ly, 30, 0, 6.28); ctx.fill(); if (th.border) { ctx.strokeStyle = th.ink; ctx.lineWidth = 2; ctx.stroke(); } ctx.fillStyle = onColor(lf, th); ctx.font = font(th, 32, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ABCDEFG'[i], lx, ly + 1); ctx.restore();
        C.text(ctx, S, { L: Ls[i], text: t, x: x + 100, y: yy + (oh - Ls[i].h) / 2, mode: 'none', color: th.cardInk });
        if (isC && revealed) C.icon(ctx, S, { name: 'check', x: x + ow - 50, y: yy + oh / 2, size: 54, color: th.ok, p: ease.outBack(clamp((S.lt - revealAt - 0.1) / 0.4)) });
      }));
    });
    y += Math.ceil(nOpt / cols) * (oh + gy) + (V ? 30 : 20);
    if (o.explanation) {
      const ea = revealAt + 0.7; const res = C.callout(ctx, S, { x: M, y, w: W, text: o.explanation, at: ea, kind: 'ok', label: o.explanationLabel || 'Why', icon: 'bulb', size: V ? 40 : 34 });
      if (o.ref) C.badge(ctx, S, { text: o.ref, x: M + W - 24, y: y - 22, at: ea + 0.3, size: V ? 30 : 26, fill: th.accent2, align: 'right' });
      y += res.h;
    }
    return { revealAt, end: y };
  };
}
