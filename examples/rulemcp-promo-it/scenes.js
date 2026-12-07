/* RuleMCP — UNOFFICIAL explainer promo, 16:9, terminal style. Same file for both languages:
 * the language comes from data.json ({ "lang": "it" } or { "lang": "en" }), on-screen texts and cues live in L.
 * Identical copy in videos/rulemcp-promo/ and videos/rulemcp-promo-en/ (only data.json changes).
 * Facts from the pixu1980/rule-mcp repo read on 2026-11-24: README (82 skills, route/serve/validate, no LLM),
 * docs/01-getting-started.md (git clone, cd rule-mcp, pnpm setup, wizard), docs/07-custom-skills.md (my-rules example),
 * CONTRIBUTING.md (small fixes = direct PR, "good first issue" label), LICENSE (MIT), TRADEMARK.md (-> "unofficial").
 */
const { C } = JSV;
const LANG = (JSV.data && JSV.data.lang) || 'it';

const L = {
  it: {
    cover: { et: 'SERVER MCP · OPEN SOURCE', l1: 'Skill deterministiche per ogni agente AI,', l2: 'senza chiamare un LLM.', unoff: 'explainer non ufficiale' },
    hook: { kicker: '// il tuo agente', q1: 'Chi controlla', q2: 'le regole?', cQ: '@chi controlla', cCode: '@scrive codice', start: '@Il tuo agente scrive' },
    prob: { kicker: '// il problema', prompt: '> aggiungi un bottone "Salva"', start: '@Chiedi lo stesso bottone', cPanels: '@tre modelli',
      model: 'modello', ok: 'stile del progetto', bad1: 'non accessibile', bad2: 'stile inventato',
      cOk: '@Oggi lo stile', cBad1: '@domani se lo dimentica', cBad2: '@se lo dimentica' },
    srv: { kicker: '// la soluzione', start: '@Rule MCP è un server', agent: 'agente', sub: 'server MCP', os: 'open source', cOs: '@MCP open source',
      local: 'gira sul tuo computer', cLocal: '@gira sul tuo computer', cThree: '@tre cose' },
    route: { start: '@Primo', req1: '"crea un componente', req2: ' React accessibile"', reqT: 'richiesta', cRoute: '@smista la richiesta',
      cIn: '@verso la skill', cLit: '@la skill giusta', cCount: '@fra ottantadue' },
    serve: { start: '@Secondo', outs: [['tool', '@come tool'], ['risorse', '@risorse'], ['prompt', '@e prompt']], agent: 'agente', agentSub: 'riceve le regole' },
    val: { start: '@Terzo', cCheck: '@controlla il codice', fail: '  ✗ 2 controlli non passati', fixLine: '# l\'agente corregge il codice...',
      cFix: '@corregge', cUntil: '@finché', cPass: '@controlli passano' },
    det: { kicker: '// il punto chiave', start: '@Il punto chiave', h1: 'dentro il server: ', h2: '0 modelli', cNo: '@nessun modello',
      model: 'modello', answer: 'risposta a41f9c', cSame: '@Stessa richiesta', cAny: '@qualunque modello', tokens: '0 token spesi', cTok: '@senza spendere token' },
    inst: { kicker: '// installazione: 3 comandi', start: '@Si installa', c1: '@clona il repository', c2: '@entra nella cartella', c3: '@lancia pi enne pi emme setup',
      wiz: '# il wizard trova i tuoi agenti e li collega', cWiz: '@Il wizard' },
    skill: { kicker: '// le tue regole', start: '@Hai regole tue', cWrite: '@Scrivi una skill', cMd: '@file Markdown', cGr: '@i guardrail che le controllano' },
    sum: { start: '@L\'intelligenza artificiale scrive', a: 'L\'AI ', b: 'scrive.', c: 'Le regole ', d: 'restano ferme.', cD: '@Le regole invece', cLine: '@restano ferme' },
    cta: { start: '@Rule MCP è open source', cMit: '@licenza MIT', star: 'Star', cStar: '@lascia una stella', cContrib: '@vuoi contribuire',
      chips: [['issue', '@apri una issue'], ['pull request', '@pull request'], ['good first issue', '@piccole correzioni']],
      foot: 'Explainer non ufficiale · RuleMCP è un progetto di Emiliano Pisu (pixu1980) · licenza MIT' },
  },
  en: {
    cover: { et: 'MCP SERVER · OPEN SOURCE', l1: 'Deterministic skills for every AI coding agent,', l2: 'without calling an LLM.', unoff: 'unofficial explainer' },
    hook: { kicker: '// your agent', q1: 'Who checks', q2: 'the rules?', cQ: '@who checks', cCode: '@writes code', start: '@Your agent writes' },
    prob: { kicker: '// the problem', prompt: '> add a "Save" button', start: '@Ask three models', cPanels: '@three models',
      model: 'model', ok: 'project style', bad1: 'not accessible', bad2: 'made-up style',
      cOk: '@Today the style', cBad1: '@Tomorrow', cBad2: '@forgotten' },
    srv: { kicker: '// the solution', start: '@RuleMCP is an open source', agent: 'agent', sub: 'MCP server', os: 'open source', cOs: '@an open source',
      local: 'runs on your machine', cLocal: '@runs on your machine', cThree: '@three things' },
    route: { start: '@One it routes', req1: '"build an accessible', req2: ' React component"', reqT: 'request', cRoute: '@routes your request',
      cIn: '@to the right skill', cLit: '@right skill', cCount: '@out of eighty-two' },
    serve: { start: '@Two it serves', outs: [['tools', '@as tools'], ['resources', '@resources'], ['prompts', '@and prompts']], agent: 'agent', agentSub: 'gets the rules' },
    val: { start: '@Three it checks', cCheck: '@checks the code', fail: '  ✗ 2 checks failed', fixLine: '# the agent fixes the code...',
      cFix: '@the agent fixes', cUntil: '@until every', cPass: '@check passes' },
    det: { kicker: '// the key point', start: '@Here\'s the key', h1: 'inside the server: ', h2: '0 models', cNo: '@no model runs',
      model: 'model', answer: 'answer a41f9c', cSame: '@Same request', cAny: '@with any model', tokens: '0 tokens spent', cTok: '@no tokens spent' },
    inst: { kicker: '// install: 3 commands', start: '@Install it with', c1: '@clone the repository', c2: '@enter the folder', c3: '@run pnpm setup',
      wiz: '# the wizard finds your agents and connects them', cWiz: '@The wizard' },
    skill: { kicker: '// your own rules', start: '@Got rules of your own', cWrite: '@Write a skill', cMd: '@Markdown file', cGr: '@the guardrails that check' },
    sum: { start: '@AI writes the code', a: 'AI ', b: 'writes the code.', c: 'The rules ', d: 'stay put.', cD: '@The rules stay put', cLine: '@stay put' },
    cta: { start: '@RuleMCP is open source', cMit: '@MIT license', star: 'Star', cStar: '@give the repository a star', cContrib: '@want to contribute',
      chips: [['issue', '@open an issue'], ['pull request', '@pull request'], ['good first issue', '@small fixes']],
      foot: 'Unofficial explainer · RuleMCP is a project by Emiliano Pisu (pixu1980) · MIT license' },
  },
}[LANG];

JSV.themes.terminale = Object.assign({}, JSV.themes['dark-tech'], {
  bg: '#080B09', bg2: '#0E1310', ink: '#E4F2E8', muted: '#7D8C82', accent: '#5CE1A0', accent2: '#4CC9F0',
  ok: '#5CE1A0', bad: '#FF5C7A', card: '#0F1612', cardInk: '#E4F2E8', marker: 'rgba(92,225,160,0.22)',
  fontMono: 'Consolas, monospace', texture: 'grid', radius: 12, shadow: 'glow',
  captionBg: 'rgba(8,11,9,0.86)', captionActive: '#5CE1A0',
});

const MONO = (s, w = 500) => w + ' ' + s + 'px Consolas, monospace';
const SANS = (s, w = 600) => w + ' ' + s + 'px "Segoe UI Semibold", "Segoe UI", sans-serif';
const H = (s) => JSV.hash(String(s));
const STAR = '#FFD166';

// ---------- drawing helpers ----------
function txt(ctx, s, x, y, font, color, align = 'left', a = 1) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha *= a; ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y); ctx.restore();
}
function win(ctx, S, x, y, w, h, title, a = 1) {
  if (a <= 0) return; const th = S.theme;
  C.alpha(ctx, a, () => {
    C.panel(ctx, S, { x, y, w, h, fill: th.card, stroke: C.hexA(th.accent, 0.35), lineWidth: 2 });
    ctx.save(); ctx.fillStyle = C.hexA(th.ink, 0.05); C.rrect(ctx, x, y, w, 46, th.radius); ctx.fill(); ctx.restore();
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { ctx.beginPath(); ctx.fillStyle = c; ctx.arc(x + 28 + i * 26, y + 23, 7, 0, 6.283); ctx.fill(); });
    if (title) txt(ctx, title, x + w / 2, y + 31, MONO(22), th.muted, 'center');
  });
}
/** typewriter line from time `at` (local or cue); returns the local end time */
function typed(ctx, S, s, x, y, at, o = {}) {
  const t0 = S.T(at), cps = o.cps || 38, lt = S.lt - t0; if (lt < 0) return t0 + s.length / cps;
  const n = Math.min(s.length, Math.floor(lt * cps) + 1), shown = s.slice(0, n);
  ctx.save(); ctx.font = o.font || MONO(34); ctx.fillStyle = o.color || S.theme.ink; ctx.textBaseline = 'alphabetic';
  if (o.glow) { ctx.shadowColor = C.hexA(o.color || S.theme.accent, 0.7); ctx.shadowBlur = 18; }
  ctx.fillText(shown, x, y);
  const done = n >= s.length, blink = Math.floor(S.t * 2.5) % 2 === 0;
  if ((!done || (o.cursor && blink)) && o.cursor !== false) { const cw = ctx.measureText(shown).width; ctx.shadowBlur = 0; ctx.fillStyle = S.theme.accent; ctx.fillRect(x + cw + 6, y - (o.size || 30), (o.size || 30) * 0.55, (o.size || 30) + 6); }
  ctx.restore(); return t0 + s.length / cps;
}
function arrow(ctx, S, x1, y1, x2, y2, at, col) {
  const p = S.pr(at, 0.5, 'inOutCubic'); if (p <= 0) return; const th = S.theme;
  const xe = x1 + (x2 - x1) * p, ye = y1 + (y2 - y1) * p;
  ctx.save(); ctx.strokeStyle = col || th.accent; ctx.fillStyle = col || th.accent; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -S.t * 30;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xe, ye); ctx.stroke(); ctx.setLineDash([]);
  if (p > 0.9) { const an = Math.atan2(y2 - y1, x2 - x1); ctx.translate(xe, ye); ctx.rotate(an); ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-16, -11); ctx.lineTo(-16, 11); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
function box(ctx, S, x, y, w, h, label, at, o = {}) {
  const p = S.pr(at, 0.5, 'outBack'); if (p <= 0) return; const th = S.theme; const col = o.color || th.accent;
  C.pop(ctx, x + w / 2, y + h / 2, 0.85 + 0.15 * Math.min(1, p), () => C.alpha(ctx, Math.min(1, p * 1.5), () => {
    C.panel(ctx, S, { x, y, w, h, fill: o.fill || th.card, stroke: C.hexA(col, o.strong ? 0.95 : 0.5), lineWidth: o.strong ? 4 : 2, glow: col });
    txt(ctx, label, x + w / 2, y + h / 2 + (o.sub ? -6 : 12), o.font || MONO(34, 700), o.ink || th.ink, 'center');
    if (o.sub) txt(ctx, o.sub, x + w / 2, y + h / 2 + 36, MONO(24), th.muted, 'center');
  }));
}
function kicker(ctx, S, s, at = 0) { txt(ctx, s, 120, 120, MONO(30, 700), S.theme.accent, 'left', S.pr(at, 0.4)); }
function mark(ctx, S, x, y, ok, at, size = 54) {
  const p = S.pr(at, 0.45, 'outBack'); if (p <= 0) return; const th = S.theme; const col = ok ? th.ok : th.bad;
  C.pop(ctx, x, y, Math.min(1.2, p), () => {
    ctx.save(); ctx.fillStyle = C.hexA(col, 0.16); ctx.beginPath(); ctx.arc(x, y, size, 0, 6.283); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = size * 0.16; ctx.lineCap = 'round'; ctx.beginPath();
    if (ok) { ctx.moveTo(x - size * 0.42, y + 2); ctx.lineTo(x - size * 0.1, y + size * 0.32); ctx.lineTo(x + size * 0.45, y - size * 0.32); }
    else { const k = size * 0.34; ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); }
    ctx.stroke(); ctx.restore();
  });
}
function starPath(ctx, cx, cy, R, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  ctx.closePath();
}
/** character rain, deterministic: a function of time only */
function rain(ctx, S, alpha = 0.13) {
  const G = '01{}[]<>/=;:$_rulemcp', cw = 34, cols = Math.ceil(S.W / cw);
  ctx.save(); ctx.font = MONO(26); ctx.textAlign = 'center';
  for (let i = 0; i < cols; i++) {
    const hs = H('c' + i), sp = 90 + (hs % 170), off = (hs >> 4) % 1400, len = 8 + (hs >> 9) % 12;
    const head = ((S.t * sp + off) % (S.H + len * 32)) - 40;
    for (let k = 0; k < len; k++) {
      const y = head - k * 32; if (y < -30 || y > S.H) continue;
      const ch = G[H(i * 131 + k * 7 + Math.floor(S.t * 7 + k)) % G.length];
      ctx.globalAlpha = alpha * (1 - k / len) * (k === 0 ? 2.2 : 1); ctx.fillStyle = k === 0 ? '#C9FFE2' : S.theme.accent;
      ctx.fillText(ch, i * cw + cw / 2, y);
    }
  }
  ctx.restore();
}
/** three-step strip at the top: 0 route, 1 serve, 2 validate */
function steps(ctx, S, cur) {
  const th = S.theme, labels = ['1 · route', '2 · serve', '3 · validate'], w = 300, gap = 40, x0 = (S.W - (3 * w + 2 * gap)) / 2;
  labels.forEach((l, i) => {
    const x = x0 + i * (w + gap), on = i === cur, done = i < cur;
    C.panel(ctx, S, { x, y: 60, w, h: 64, fill: on ? C.hexA(th.accent, 0.18) : th.card, stroke: on ? th.accent : C.hexA(th.ink, done ? 0.35 : 0.15), lineWidth: on ? 3 : 2, shadow: on ? 'glow' : 'none' });
    txt(ctx, (done ? '✓ ' : '') + l, x + w / 2, 103, MONO(28, on ? 700 : 500), on ? th.accent : done ? th.ink : th.muted, 'center');
  });
}

// code the agent "writes" in the opening (fast, just for atmosphere)
const HOOK_CODE = ['export function Button({ label }) {', '  return (', '    <button type="button"', '      className="btn btn-primary">', '      {label}', '    </button>', '  );', '}'];

/* ---------- cover (7 s before the voice) ----------
 * Cinematic intro language: low run over a dark grid, a glowing line
 * as a trajectory, gates flying by, big texts entering blurred at the bottom left.
 * Here the line is the code flowing and the gates are the guardrails: they turn green (✓) as you pass through them.
 * Hand-rolled perspective projection (x, y, z) -> screen; everything depends on S.lt only. */
const COVER = { title: 1.8, l1: 2.7, l2: 3.5, warp: 5.3 };
function drawCover(ctx, S) {
  const th = S.theme, t = S.lt, W = S.W, HH = S.H, HZ = 500, CX = 1230, F = 900, CAM = 1;   // pista a destra: i testi stanno a sinistra
  const wt = Math.max(0, t - COVER.warp), travel = 7 * t + 20 * wt * wt;          // velocità 7, poi accelera
  const P = (x, y, z) => [CX + x * F / z, HZ + (CAM - y) * F / z];
  const X = (z) => 1.4 * Math.sin((z + travel) * 0.07) + 0.7 * Math.sin((z + travel) * 0.19 + 1.3);
  const X0 = X(1.6), XS = (z) => X(z) - X0;                                        // la camera segue la traiettoria
  const fade = S.clamp(t / 0.8);
  ctx.save(); ctx.globalAlpha *= fade;
  let g = ctx.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0, '#040605'); g.addColorStop(1, '#0B1912'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, HZ);
  ctx.fillStyle = '#050807'; ctx.fillRect(0, HZ, W, HH - HZ);
  g = ctx.createRadialGradient(CX, HZ, 0, CX, HZ, 760); g.addColorStop(0, 'rgba(92,225,160,0.20)'); g.addColorStop(1, 'rgba(92,225,160,0)'); ctx.fillStyle = g; ctx.fillRect(0, HZ - 360, W, 720);
  for (let i = 0; i < 80; i++) { const hs = H('st' + i); ctx.globalAlpha = fade * (0.12 + ((hs >> 5) % 50) / 220); ctx.fillStyle = '#CFEFDF'; ctx.fillRect(hs % W, (hs >> 11) % (HZ - 30), 2, 2); }
  ctx.globalAlpha = fade;
  // floor: lines along the track and crossing lines scrolling by
  ctx.lineWidth = 1.5;
  for (let x = -13.5; x <= 13.5; x += 1.5) { const [x1, y1] = P(x - X0 * 0.3, 0, 1.25), [x2, y2] = P(x - X0 * 0.3, 0, 90); ctx.strokeStyle = 'rgba(92,225,160,0.17)'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  for (let k = 0; k < 36; k++) {
    const z = 1.25 + (((k * 2.5 - travel) % 90) + 90) % 90; const [xa, ya] = P(-16, 0, z), [xb] = P(16, 0, z);
    ctx.strokeStyle = 'rgba(92,225,160,' + (0.07 + 0.32 * Math.min(1, 5 / z)).toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, ya); ctx.stroke();
  }
  // track edge lights: green on the left, cyan on the right
  for (let k = 0; k < 30; k++) {
    const z = 1.4 + (((k * 3 - travel) % 90) + 90) % 90; const a = Math.min(1, 10 / z), r = Math.max(1.5, 9 / z * 2.2);
    [[-6, th.accent], [6, th.accent2]].forEach(([sx, col]) => { const [px, py] = P(sx + XS(z) * 0.5, 0.05, z); ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(px, py, r, 0, 6.283); ctx.fill(); ctx.restore(); });
  }
  // trajectory (the code flowing): a solid green line and a second faint, offset one
  const line = (dz, dx, col, lw, a) => {
    ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.shadowColor = col; ctx.shadowBlur = 22; ctx.beginPath();
    let first = true; for (let z = 1.4; z < 80; z *= 1.025) { const [px, py] = P(XS(z + dz) + dx, 0.02, z); if (first) { ctx.moveTo(px, py); first = false; } else ctx.lineTo(px, py); }
    ctx.stroke(); ctx.restore();
  };
  line(9, 0.9, th.accent2, 3, 0.35);
  line(0, 0, th.accent, 6, 1);
  // gates = guardrails: cyan far away, green with ✓ once you pass through
  for (let i = 0; i < 8; i++) {
    const z = 1.5 + (((i * 11 + 6 - travel) % 88) + 88) % 88; if (z > 70) continue;
    const gx = XS(z), w = 2.6, h = 1.8, passed = z < 9, a = Math.min(1, 16 / z) * S.clamp((z - 3.2) / 2.2);   // sfuma prima di arrivare addosso
    const [x1, y1] = P(gx - w / 2, h, z), [x2, y2] = P(gx + w / 2, 0, z), col = passed ? th.ok : th.accent2;
    ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, 26 / z); ctx.shadowColor = col; ctx.shadowBlur = passed ? 30 : 12;
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    if (passed) { ctx.fillStyle = col; ctx.font = MONO(Math.min(90, 260 / z), 700); ctx.textAlign = 'center'; ctx.fillText('✓', (x1 + x2) / 2, y1 - 10); }
    ctx.restore();
  }
  // "now" head
  { const [hx, hy] = P(XS(3.2), 0.02, 3.2); ctx.save(); ctx.fillStyle = '#E9FFF4'; ctx.shadowColor = th.accent; ctx.shadowBlur = 40; ctx.beginPath(); ctx.arc(hx, hy, 11, 0, 6.283); ctx.fill(); ctx.restore(); }
  // vignette and veil at the bottom for the texts
  g = ctx.createRadialGradient(CX, 540, 300, CX, 540, 1250); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.75)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, HH);
  g = ctx.createLinearGradient(0, 560, 0, HH); g.addColorStop(0, 'rgba(4,6,5,0)'); g.addColorStop(1, 'rgba(4,6,5,0.85)'); ctx.fillStyle = g; ctx.fillRect(0, 560, W, HH - 560);
  ctx.restore();

  // texts: header and a block at the bottom left that enters blurred and leaves before the speed burst
  const out = 1 - S.pr(COVER.warp + 0.5, 0.6, 'inOutCubic');
  const su = (at, d, fn, dy = 30) => { const k = S.pr(at, d); if (k <= 0 || out <= 0) return; ctx.save(); ctx.globalAlpha *= k * out; ctx.translate(0, (1 - k) * dy); if (k < 1) ctx.filter = 'blur(' + ((1 - k) * 8).toFixed(1) + 'px)'; fn(); ctx.restore(); };
  su(0.3, 0.6, () => {
    ctx.fillStyle = th.accent; ctx.fillRect(56, 44, 8, 34);
    txt(ctx, 'rule-mcp', 78, 72, MONO(30, 700), th.ink);
    ctx.save(); ctx.font = MONO(22); ctx.letterSpacing = '4px'; ctx.fillStyle = th.muted; ctx.textAlign = 'right'; ctx.fillText(L.cover.unoff.toUpperCase(), W - 56, 70); ctx.restore();
  }, 0);
  su(1.0, 0.5, () => {
    ctx.save(); ctx.fillStyle = th.accent; ctx.shadowColor = th.accent; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(118, 612, 6, 0, 6.283); ctx.fill(); ctx.restore();
    ctx.save(); ctx.font = MONO(24, 500); ctx.letterSpacing = '5px'; ctx.fillStyle = th.muted; ctx.fillText(L.cover.et, 140, 621); ctx.restore();
  }, 16);
  su(COVER.title, 0.55, () => { ctx.save(); ctx.font = MONO(176, 700); ctx.fillStyle = th.ink; ctx.shadowColor = C.hexA(th.accent, 0.45); ctx.shadowBlur = 44; ctx.fillText('RuleMCP', 104, 800); ctx.restore(); });
  su(COVER.l1, 0.45, () => txt(ctx, L.cover.l1, 112, 880, SANS(54, 600), th.ink), 20);
  su(COVER.l2, 0.45, () => { ctx.save(); ctx.shadowColor = th.accent; ctx.shadowBlur = 26; txt(ctx, L.cover.l2, 112, 950, SANS(54, 700), th.accent); ctx.restore(); }, 20);
}

JSV.defineVideo({
  width: 1920, height: 1080, fps: 30,
  duration: 'audio', tail: 1.5,
  theme: 'terminale',
  audio: 'audio/voice_cover.mp3',
  transition: 0.35,
  /* Sound effects (scripts/sfx.py): time = when the element is SEEN.
   * outCubic fade -> + 0.05 · boxes and badges outBack (opacity full at once) -> + 0.06..0.08 · ✓/✗ -> + 0.1
   * typed text: 'key' burst as long as chars / cps. Gains already tuned on Pisu's video (critique PASS). */
  sfx: () => {
    const c = (p) => JSV.cue(p.replace(/^@/, ''));
    const E = [];
    // 'balance' critique: effects too low overall; English has shorter pauses, more sounds fall on the words
    const GAIN = LANG === 'en' ? 1.2 : 2.0, V = LANG === 'en' ? 0.5 : 1;
    const bk = LANG === 'en' ? 0.55 : 0.35, BIG = { whoosh: bk, riser: bk, success: bk };   // 'balance' critique: the big sounds were 6-9 dB above the rest
    const ev = (t, type, g, extra) => E.push(Object.assign({ t, type, g: +(g * GAIN * (BIG[type] || 1)).toFixed(2) }, extra || {}));
    const keys = (t, chars, cps, g = 1.0) => ev(t, 'key', g, { len: +(chars / cps).toFixed(2), n: Math.max(4, Math.round(chars / 3)) });
    // cover (times from COVER, the same as the scene)
    ev(0.05, 'whoosh', 0.5);
    ev(COVER.title - 1.6, 'riser', 0.45, { len: 1.55 });
    // on the title the music kick does the hit (it enters at COVER.title): a 'hit' here would add to the lows
    ev(COVER.l2 + 0.05, 'chime', 0.5);
    ev(COVER.warp + 0.3, 'whoosh', 0.6);
    // opening
    const h0 = c(L.hook.start);
    ev(h0 + 0.15, 'whoosh', 0.6);
    keys(h0 + 0.3, 60, 60, 0.8);
    ev(c(L.hook.cQ) + 0.05, 'whoosh', 0.5);
    // problem
    const ps = c(L.prob.start);
    keys(ps + 0.3, L.prob.prompt.length, 38);
    [0, 1, 2].forEach((i) => ev(c(L.prob.cPanels) + i * 0.35 + 0.05, 'pop', 0.9));
    ev(c(L.prob.cOk) + 0.1, 'chime', 0.8);
    ev(c(L.prob.cBad1) + 0.1, 'click', 0.6);
    // server
    const sv = c(L.srv.start);
    ev(sv + 0.28, 'pop', 0.9 * V);
    ev(sv + 0.58, 'pop', 1.0);
    ev(c(L.srv.cOs) + 0.06, 'pop', 0.8);
    ev(c(L.srv.cLocal) + 0.06, 'pop', 0.9);
    [0, 1, 2].forEach((i) => ev(c(L.srv.cThree) + i * 0.3 + 0.08, 'click', 0.15));
    // route
    ev(c(L.route.cRoute) + 0.08, 'pop', 0.9);
    const tIn = c(L.route.cIn), tLit = c(L.route.cLit) + 0.5;
    ev(tIn + 0.1, 'riser', 0.5, { len: +Math.max(0.3, tLit - tIn - 0.1).toFixed(2) });
    ev(tLit, 'chime', 0.55);
    // serve
    L.serve.outs.forEach(([, p]) => ev(c(p) + 0.33, 'pop', 1.0));
    ev(c(L.serve.outs[2][1]) + 0.68, 'pop', 0.6 * V);
    // validate (same math as the scene)
    const v1 = c(L.val.cCheck); keys(v1, 17, 38);
    const t1 = v1 + 17 / 38; ev(t1 + 0.35, 'click', 0.3);
    const v2 = c(L.val.cFix); keys(v2, L.val.fixLine.length, 45, 0.85);
    const t2 = v2 + L.val.fixLine.length / 45, v3 = Math.max(t2 + 0.2, c(L.val.cUntil)); keys(v3, 17, 38);
    const ta = Math.max(v3 + 17 / 38 + 0.2, c(L.val.cPass)); ev(ta + 0.05, 'success', 1.0);
    // determinism
    ev(c(L.det.cNo) + 0.05, 'whoosh', 0.6);
    [c(L.det.cSame), c(L.det.cAny)].forEach((at) => ev(at + 1.08, 'click', 1.1));
    ev(c(L.det.cTok) + 0.06, 'chime', 0.8);
    // installation
    const ic = [[L.inst.c1, 52], [L.inst.c2, 11], [L.inst.c3, 13]];
    ic.forEach(([cue, n]) => keys(c(cue), n, 40));
    ev(c(L.inst.cWiz) + 0.05, 'success', 0.7);
    [0, 1, 2, 3, 4].forEach((i) => ev(c(L.inst.cWiz) + 0.8 + i * 0.15 + 0.06, 'tick', 0.45));
    // skill
    ev(c(L.skill.cWrite) + 0.05, 'pop', 0.3);
    ev(c(L.skill.cMd) + 0.05, 'click', 0.7);
    ev(c(L.skill.cGr) + 0.05, 'click', 0.7);
    // summary
    ev(c(L.sum.start) + 0.15, 'whoosh', 0.6);
    ev(c(L.sum.cD) + 0.05, 'chime', 0.3 * V);
    // call to action
    ev(c(L.cta.start) + 0.15, 'whoosh', 0.6);
    ev(c(L.cta.cMit) + 0.06, 'pop', 0.9);
    ev(c(L.cta.cStar) + 0.1, 'chime', 1.0);
    L.cta.chips.forEach(([, p]) => ev(c(p) + 0.06, 'pop', 0.55 * V));
    return E;
  },
  scenes: [
    { id: 'cover', start: 0, transition: 0.6, note: 'cover: run over the grid, guardrail gates, title', draw(ctx, S) { drawCover(ctx, S); } },

    { id: 'hook', start: L.hook.start, note: 'the agent writes, who checks?', draw(ctx, S) {
      const th = S.theme; rain(ctx, S, 0.1);
      kicker(ctx, S, L.hook.kicker, 0.1);
      const q = S.pr(L.hook.cQ, 0.6);
      C.alpha(ctx, 1 - 0.6 * q, () => {
        win(ctx, S, 160, 200, 900, 560, 'Button.jsx', S.pr(0.1, 0.4));
        HOOK_CODE.forEach((l, i) => typed(ctx, S, l, 210, 320 + i * 54, 0.3 + i * 0.13, { size: 28, font: MONO(32), cps: 60, color: i === 0 || i === 7 ? th.accent2 : th.ink, cursor: false }));
      });
      C.alpha(ctx, q, () => {
        txt(ctx, L.hook.q1, 1180, 470, SANS(100, 700), th.ink, 'left');
        ctx.save(); ctx.shadowColor = th.accent; ctx.shadowBlur = 24; txt(ctx, L.hook.q2, 1180, 590, SANS(100, 700), th.accent, 'left'); ctx.restore();
      });
    } },

    { id: 'problem', start: L.prob.start, note: 'three models, three answers', draw(ctx, S) {
      const th = S.theme; kicker(ctx, S, L.prob.kicker);
      win(ctx, S, 120, 160, 1680, 110, 'prompt', S.pr(0.1, 0.4));
      typed(ctx, S, L.prob.prompt, 170, 245, 0.3, { size: 30, cursor: false });
      const P = [
        { code: ['<button type="button"', '  class="btn">', '  Salva', '</button>'], ok: true, note: L.prob.ok, at: L.prob.cOk },
        { code: ['<div onclick="save()">', '  Salva', '</div>'], ok: false, note: L.prob.bad1, at: L.prob.cBad1 },
        { code: ['<Button variant="primary"', '  style={{color:"#999"}}>', '  salva', '</Button>'], ok: false, note: L.prob.bad2, at: L.prob.cBad2 },
      ];
      if (LANG === 'en') { P[0].code[2] = '  Save'; P[1].code[1] = '  Save'; P[2].code[2] = '  save'; }
      P.forEach((m, i) => {
        const x = 120 + i * 580, y = 320, a = S.pr(S.T(L.prob.cPanels) + i * 0.35, 0.5);
        win(ctx, S, x, y, 520, 400, L.prob.model + ' ' + 'ABC'[i], a);
        C.alpha(ctx, a, () => m.code.forEach((l, j) => txt(ctx, l, x + 30, y + 110 + j * 46, MONO(29), j === 0 || j === m.code.length - 1 ? th.accent2 : th.ink)));
        mark(ctx, S, x + 70, y + 470, m.ok, m.at, 40);
        txt(ctx, m.note, x + 130, y + 482, SANS(34, 600), m.ok ? th.ok : th.bad, 'left', S.pr(m.at, 0.4));
      });
    } },

    { id: 'server', start: L.srv.start, note: 'the server and the three things', draw(ctx, S) {
      const th = S.theme; kicker(ctx, S, L.srv.kicker);
      box(ctx, S, 160, 420, 360, 180, L.srv.agent, 0.2, { sub: 'Claude, Cursor, ...', color: th.accent2 });
      arrow(ctx, S, 530, 510, 700, 510, 0.7);
      box(ctx, S, 720, 300, 1040, 420, '', 0.5, { strong: true });
      C.alpha(ctx, S.pr(0.6, 0.5), () => {
        txt(ctx, 'rule-mcp', 1240, 400, MONO(64, 700), th.ink, 'center');
        txt(ctx, L.srv.sub, 1240, 450, MONO(30), th.muted, 'center');
      });
      C.badge(ctx, S, { text: L.srv.os, x: 1240, y: 250, align: 'center', at: L.srv.cOs, fill: th.accent, size: 28 });
      C.badge(ctx, S, { text: L.srv.local, x: 1240, y: 760, align: 'center', at: L.srv.cLocal, fill: th.accent2, size: 30 });
      ['route', 'serve', 'validate'].forEach((l, i) => box(ctx, S, 780 + i * 330, 520, 300, 120, (i + 1) + ' · ' + l, S.T(L.srv.cThree) + i * 0.3, { font: MONO(32, 700) }));
    } },

    { id: 'route', start: L.route.start, note: '82 skills, one lights up', draw(ctx, S) {
      const th = S.theme; steps(ctx, S, 0);
      win(ctx, S, 100, 330, 520, 170, L.route.reqT, S.pr(0.1, 0.4));
      C.alpha(ctx, S.pr(0.2, 0.4), () => { txt(ctx, L.route.req1, 140, 420, MONO(32), th.ink); txt(ctx, L.route.req2, 140, 466, MONO(32), th.ink); });
      arrow(ctx, S, 630, 415, 700, 415, L.route.cRoute);
      box(ctx, S, 710, 355, 240, 120, 'rule_tool', L.route.cRoute, { sub: 'router', font: MONO(30, 700) });
      arrow(ctx, S, 960, 415, 1010, 415, L.route.cIn);
      const N = 82, cols = 14, cs = 50, gp = 8, gx = 1030, gy = 250, PICK = 33;
      const tLit = S.T(L.route.cLit) + 0.5, tIn = S.T(L.route.cIn);
      for (let k = 0; k < N; k++) {
        const r = Math.floor(k / cols), c = k % cols, x = gx + c * (cs + gp), y = gy + r * (cs + gp);
        const a = S.pr(tIn + k * 0.008, 0.3); if (a <= 0) continue;
        const scan = S.lt > tIn + 0.4 && S.lt < tLit && (Math.floor((S.lt - tIn) * 40) % N) === k;
        const lit = k === PICK && S.lt >= tLit;
        C.alpha(ctx, a * (lit || S.lt < tLit ? 1 : 0.7), () => {
          ctx.save(); ctx.fillStyle = lit ? th.accent : scan ? C.hexA(th.accent, 0.55) : C.hexA(th.ink, 0.16);
          if (lit) { ctx.shadowColor = th.accent; ctx.shadowBlur = 30; }
          C.rrect(ctx, x, y, cs, cs, 6); ctx.fill(); ctx.restore();
        });
      }
      const pc = S.pr(L.route.cCount, 0.9);
      if (pc > 0) txt(ctx, Math.round(82 * pc) + ' skill' + (LANG === 'en' ? 's' : ''), gx, gy - 30, MONO(34, 700), th.accent, 'left', Math.min(1, pc * 3));
      C.badge(ctx, S, { text: 'rule_tool_frontend_react', x: gx + 406, y: 650, align: 'center', at: tLit + 0.1, fill: th.accent, size: 30 });
    } },

    { id: 'serve', start: L.serve.start, note: 'tools, resources, prompts', draw(ctx, S) {
      const th = S.theme; steps(ctx, S, 1);
      win(ctx, S, 120, 300, 520, 400, 'skill · frontend_react', S.pr(0.1, 0.4));
      C.alpha(ctx, S.pr(0.3, 0.5), () => {
        txt(ctx, '## Rules', 160, 410, MONO(32, 700), th.accent);
        [380, 330, 410, 290, 360].forEach((w, i) => { ctx.save(); ctx.fillStyle = C.hexA(th.ink, 0.16); C.rrect(ctx, 160, 445 + i * 44, w, 16, 8); ctx.fill(); ctx.restore(); });
      });
      const last = L.serve.outs[2][1];
      L.serve.outs.forEach(([l, at], i) => {
        const y = 300 + i * 140;
        arrow(ctx, S, 650, 500, 860, y + 50, at);
        box(ctx, S, 880, y, 360, 100, l, S.T(at) + 0.25, { font: MONO(34, 700), color: th.accent2 });
        arrow(ctx, S, 1250, y + 50, 1440, 500, S.T(last) + 0.35);
      });
      box(ctx, S, 1460, 410, 340, 180, L.serve.agent, S.T(last) + 0.6, { sub: L.serve.agentSub, color: th.accent2 });
    } },

    { id: 'validate', start: L.val.start, note: 'check, fix, allPass', draw(ctx, S) {
      const th = S.theme; steps(ctx, S, 2);
      win(ctx, S, 260, 180, 1400, 640, 'guardrails', S.pr(0.1, 0.4));
      const Y = 300, X = 320, D = 78;
      const t1 = typed(ctx, S, '$ rule_tool_check', X, Y, L.val.cCheck, { size: 30, cursor: false });
      C.alpha(ctx, S.pr(t1 + 0.3, 0.3), () => txt(ctx, L.val.fail, X, Y + D, MONO(34, 700), th.bad));
      const t2 = typed(ctx, S, L.val.fixLine, X, Y + 2 * D, L.val.cFix, { size: 30, color: th.muted, cursor: false, cps: 45 });
      const t3 = typed(ctx, S, '$ rule_tool_check', X, Y + 3 * D, Math.max(t2 + 0.2, S.T(L.val.cUntil)), { size: 30, cursor: false });
      const ta = Math.max(t3 + 0.2, S.T(L.val.cPass));
      C.alpha(ctx, S.pr(ta, 0.3), () => { ctx.save(); ctx.shadowColor = th.ok; ctx.shadowBlur = 24; txt(ctx, '  ✓ allPass: true', X, Y + 4 * D + 10, MONO(52, 700), th.ok); ctx.restore(); });
      mark(ctx, S, 1500, 640, true, ta + 0.2, 70);
    } },

    { id: 'determinism', start: L.det.start, note: 'no model inside the server', draw(ctx, S) {
      const th = S.theme; kicker(ctx, S, L.det.kicker);
      C.alpha(ctx, S.pr(L.det.cNo, 0.5), () => {
        ctx.save(); ctx.font = SANS(76, 700); ctx.textAlign = 'left'; const w1 = ctx.measureText(L.det.h1).width, w2 = ctx.measureText(L.det.h2).width;
        const x0 = (S.W - w1 - w2) / 2; ctx.fillStyle = th.ink; ctx.fillText(L.det.h1, x0, 250); ctx.fillStyle = th.accent; ctx.fillText(L.det.h2, x0 + w1, 250); ctx.restore();
      });
      [0, 1, 2].forEach((i) => {
        const y = 330 + i * 150, at = i === 0 ? S.T(L.det.cSame) : S.T(L.det.cAny) + (i - 1) * 0.4;
        box(ctx, S, 200, y, 320, 100, L.det.model + ' ' + 'ABC'[i], at, { font: MONO(32, 700), color: th.accent2 });
        arrow(ctx, S, 530, y + 50, 680, y + 50, at + 0.3);
        box(ctx, S, 700, y, 420, 100, 'rule-mcp', at + 0.5, { font: MONO(34, 700) });
        arrow(ctx, S, 1130, y + 50, 1280, y + 50, at + 0.8);
        box(ctx, S, 1300, y, 420, 100, L.det.answer, at + 1.0, { font: MONO(32, 700), color: th.ok, ink: th.ok });
      });
      C.badge(ctx, S, { text: L.det.tokens, x: S.W / 2, y: 830, align: 'center', at: L.det.cTok, fill: th.accent, size: 38 });
    } },

    { id: 'install', start: L.inst.start, note: 'git clone, cd, pnpm setup', draw(ctx, S) {
      const th = S.theme; kicker(ctx, S, L.inst.kicker);
      win(ctx, S, 200, 190, 1520, 560, 'terminal', S.pr(0.1, 0.4));
      const X = 260, Y = 310, D = 90;
      typed(ctx, S, '$ git clone https://github.com/pixu1980/rule-mcp.git', X, Y, L.inst.c1, { size: 30, font: MONO(36), cps: 40, cursor: false });
      typed(ctx, S, '$ cd rule-mcp', X, Y + D, L.inst.c2, { size: 30, font: MONO(36), cps: 40, cursor: false });
      typed(ctx, S, '$ pnpm setup', X, Y + 2 * D, L.inst.c3, { size: 30, font: MONO(36, 700), cps: 40, color: th.accent, cursor: false });
      C.alpha(ctx, S.pr(L.inst.cWiz, 0.5), () => txt(ctx, L.inst.wiz, X, Y + 3 * D + 20, MONO(32), th.muted));
      // agents supported by the installer (docs/22-install-targets.md)
      const ag = ['claude', 'codex', 'cursor', 'copilot', 'gemini'], tw = S.T(L.inst.cWiz) + 0.8;
      ag.forEach((n, i) => C.badge(ctx, S, { text: '✓ ' + n, x: X + 20 + i * 210, y: Y + 3 * D + 90, at: tw + i * 0.15, fill: th.accent2, size: 28 }));
    } },

    { id: 'skill', start: L.skill.start, note: 'SKILL.md + guardrails', draw(ctx, S) {
      const th = S.theme; kicker(ctx, S, L.skill.kicker);
      const aT = S.pr(L.skill.cWrite, 0.5);
      C.alpha(ctx, aT, () => {
        txt(ctx, '.rule-mcp/skills/my-rules/', 160, 260, MONO(34, 700), th.ink);
        txt(ctx, '├─ SKILL.md', 190, 320, MONO(34), S.lt >= S.T(L.skill.cMd) ? th.accent : th.ink);
        txt(ctx, '└─ guardrails/index.js', 190, 380, MONO(34), S.lt >= S.T(L.skill.cGr) ? th.accent2 : th.ink);
      });
      const aM = S.pr(L.skill.cMd, 0.5);
      win(ctx, S, 160, 450, 760, 400, 'SKILL.md', aM);
      C.alpha(ctx, aM, () => ['---', 'name: my-rules', 'exposeTool: true', 'guardrails: [myco-no-todo]', '---', '## Rules', '- No TODO comments.'].forEach((l, i) =>
        txt(ctx, l, 200, 540 + i * 42, MONO(28), i === 5 ? th.accent : l === '---' ? th.muted : th.ink)));
      const aG = S.pr(L.skill.cGr, 0.5);
      win(ctx, S, 1000, 450, 760, 400, 'guardrails/index.js', aG);
      C.alpha(ctx, aG, () => ['export const noTodo = {', '  id: "myco-no-todo",', '  check: (code) => {', '    const found = code.includes("TODO");', '    return { pass: !found, ... };', '  },', '};'].forEach((l, i) =>
        txt(ctx, l, 1040, 540 + i * 42, MONO(26), i === 3 ? th.accent2 : th.ink)));
    } },

    { id: 'summary', start: L.sum.start, note: 'summary line', draw(ctx, S) {
      const th = S.theme;
      const a1 = S.pr(0.1, 0.5), j = S.boil(10);
      ctx.save(); ctx.globalAlpha *= a1; ctx.font = SANS(110, 700); ctx.textAlign = 'left';
      const s1 = L.sum.a + L.sum.b; let x = 300;
      for (let i = 0; i < s1.length; i++) { const dx = ((H(i * 17 + j) % 9) - 4), dy = ((H(i * 29 + j) % 9) - 4); ctx.fillStyle = i >= L.sum.a.length ? th.accent2 : th.ink; ctx.fillText(s1[i], x + dx, 420 + dy); x += ctx.measureText(s1[i]).width; }
      ctx.restore();
      C.alpha(ctx, S.pr(L.sum.cD, 0.5), () => {
        ctx.save(); ctx.font = SANS(110, 700); ctx.fillStyle = th.ink; ctx.fillText(L.sum.c, 300, 640);
        const w = ctx.measureText(L.sum.c).width; ctx.fillStyle = th.accent; ctx.shadowColor = th.accent; ctx.shadowBlur = 20; ctx.fillText(L.sum.d, 300 + w, 640);
        const wd = ctx.measureText(L.sum.d).width; ctx.restore();
        ctx.save(); ctx.fillStyle = th.accent; ctx.fillRect(300, 680, (w + wd) * S.pr(L.sum.cLine, 0.8, 'inOutCubic'), 6); ctx.restore();
      });
    } },

    { id: 'cta', start: L.cta.start, note: 'MIT, star, contribute', draw(ctx, S) {
      const th = S.theme; rain(ctx, S, 0.07 * S.pr(0, 1));
      const a = S.pr(0.1, 0.6);
      txt(ctx, 'RuleMCP', S.W / 2, 250 + (1 - a) * 20, MONO(104, 700), th.ink, 'center', a);
      C.badge(ctx, S, { text: 'open source', x: S.W / 2 - 140, y: 300, align: 'center', at: 0.4, fill: th.accent, size: 30 });
      C.badge(ctx, S, { text: 'MIT', x: S.W / 2 + 120, y: 300, align: 'center', at: L.cta.cMit, fill: th.accent2, size: 30 });
      // pulsante stella
      const ps = S.pr(L.cta.cStar, 0.6, 'outBack');
      if (ps > 0) {
        const bx = S.W / 2 - 170, by = 400, bw = 340, bh = 96, cx = bx + 62, cy = by + bh / 2;
        C.pop(ctx, bx + bw / 2, by + bh / 2, 0.85 + 0.15 * Math.min(1, ps), () => C.alpha(ctx, Math.min(1, ps * 1.5), () => {
          C.panel(ctx, S, { x: bx, y: by, w: bw, h: bh, fill: th.card, stroke: STAR, lineWidth: 3, glow: STAR });
          const fill = S.pr(S.T(L.cta.cStar) + 0.25, 0.4, 'outBack');
          ctx.save(); starPath(ctx, cx, cy, 30 * (1 + 0.25 * Math.sin(Math.min(1, fill) * Math.PI)), 13); ctx.lineWidth = 4; ctx.strokeStyle = STAR; ctx.stroke();
          if (fill > 0) { ctx.globalAlpha *= Math.min(1, fill); ctx.fillStyle = STAR; ctx.shadowColor = STAR; ctx.shadowBlur = 24; ctx.fill(); } ctx.restore();
          txt(ctx, L.cta.star, bx + 120, by + 63, SANS(46, 700), th.ink, 'left');
        }));
      }
      typed(ctx, S, 'github.com/pixu1980/rule-mcp', 640, 610, L.cta.cStar, { size: 36, font: MONO(44, 700), color: th.accent, cursor: true, cps: 30, glow: true });
      const tc = S.T(L.cta.cContrib);
      txt(ctx, LANG === 'en' ? 'contribute:' : 'contribuisci:', S.W / 2, 700, MONO(30), th.muted, 'center', S.pr(tc, 0.4));
      const widths = [180, 280, 360], gap = 40, tot = widths.reduce((x, y) => x + y, 0) + gap * 2; let x0 = (S.W - tot) / 2;
      L.cta.chips.forEach(([l, at], i) => { box(ctx, S, x0, 730, widths[i], 84, l, at, { font: MONO(30, 700), color: i === 2 ? th.accent : th.accent2 }); x0 += widths[i] + gap; });
      txt(ctx, L.cta.foot, S.W / 2, 880, SANS(24, 500), th.muted, 'center', S.pr(0.8, 0.6));
    } },
  ],
  overlays: [
    (ctx, S) => C.captions(ctx, S, { y: 990, size: 38 }),
    (ctx, S) => C.progress(ctx, S, { h: 6 }),
  ],
});
