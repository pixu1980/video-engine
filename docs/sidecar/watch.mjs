/**
 * Sidecar idle watcher (docs/sidecar/MANDATE.md section 2).
 *
 * Finds the other chat's session file for this project, watches it, and reports when it has been
 * quiet for `idle.quietSeconds`. It also reads the outbox, so a delivery that nobody consumed becomes
 * visible as a stalled delivery instead of silence.
 *
 *   node docs/sidecar/watch.mjs            # foreground
 *   node docs/sidecar/watch.mjs --detach    # prints the pid and returns
 *
 * Output:
 *   docs/sidecar/idle-state.json  current state, machine readable
 *   docs/sidecar/watcher.log      transitions only, append only
 *
 * Testable: `readOutbox(file)` and `describe(record)` are exported, the loop only starts when the
 * file is the entry point, and every path plus the two thresholds can be overridden with
 * SIDECAR_CONFIG, SIDECAR_OUTBOX, SIDECAR_STATE, SIDECAR_LOG, SIDECAR_TARGET, SIDECAR_QUIET_MS,
 * SIDECAR_TICK_MS, SIDECAR_STALL_MS. See test-watcher.mjs.
 *
 * No dependency: fs and path only, so it keeps running while the repo changes under it.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..');

const HEADER_BYTES = 4096;
const TAIL_BYTES = 64 * 1024;

function readConfig() {
  const file = process.env.SIDECAR_CONFIG ?? path.join(HERE, 'config.json');
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

export const CONFIG = readConfig();

export const PATHS = {
  sessions: path.join(os.homedir(), '.pi', 'agent', 'sessions'),
  outbox: process.env.SIDECAR_OUTBOX ?? path.join(ROOT, CONFIG.outbox?.file ?? 'docs/sidecar/outbox.md'),
  state: process.env.SIDECAR_STATE ?? path.join(HERE, 'idle-state.json'),
  log: process.env.SIDECAR_LOG ?? path.join(HERE, 'watcher.log'),
  lock: process.env.SIDECAR_LOCK ?? path.join(HERE, 'watch.pid'),
  watermark: process.env.SIDECAR_WATERMARK ?? path.join(HERE, 'watermark.json'),
  turn: process.env.SIDECAR_TURN ?? path.join(HERE, 'turn.json'),
  busy: process.env.SIDECAR_BUSY ?? path.join(ROOT, '.busy.json'),
  reports: process.env.SIDECAR_REPORTS ?? path.join(HERE, 'reports'),
  sealed: process.env.SIDECAR_SEALED ?? path.join(HERE, 'report-integrity.json'),
  target: process.env.SIDECAR_TARGET ?? null,
};

export const QUIET_MS = Number(process.env.SIDECAR_QUIET_MS ?? (CONFIG.idle?.quietSeconds ?? 90) * 1000);
export const TICK_MS = Number(process.env.SIDECAR_TICK_MS ?? CONFIG.idle?.pollIntervalMs ?? 1000);
/** An armed outbox plus an idle target for this long means nobody is polling: report it. */
export const STALL_MS = process.env.SIDECAR_STALL_MS
  ? Number(process.env.SIDECAR_STALL_MS)
  : (CONFIG.outbox?.stallAfterSeconds ?? 300) * 1000;

const log = (line) => fs.appendFileSync(PATHS.log, `${new Date().toISOString()} ${line}\n`);

function readHeaderCwd(file) {
  try {
    const fd = fs.openSync(file, 'r');
    try {
      const buf = Buffer.alloc(HEADER_BYTES);
      const read = fs.readSync(fd, buf, 0, HEADER_BYTES, 0);
      const firstLine = buf.subarray(0, read).toString('utf8').split('\n')[0];
      return JSON.parse(firstLine).cwd ?? null;
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
}

function readLastRecord(file) {
  try {
    const { size } = fs.statSync(file);
    const start = Math.max(0, size - TAIL_BYTES);
    const fd = fs.openSync(file, 'r');
    let text;
    try {
      const buf = Buffer.alloc(size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      text = buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
    const lines = text.split('\n').filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      try {
        return JSON.parse(lines[i]);
      } catch {
        // a partial first line from the tail slice: keep walking back
      }
    }
  } catch {
    // file vanished between listing and reading
  }
  return null;
}

export function describe(record) {
  if (!record) return { type: 'unknown', role: null };
  return { type: record.type ?? 'unknown', role: record.message?.role ?? null };
}

/**
 * Outbox contract: exactly one fenced `text` block. Its body is the pending instruction, and
 * `(empty - nothing pending)` means nothing is pending. A second block is counted so the caller can
 * warn: a poller that reads every block sees the placeholder and misses the command.
 */
export function readOutbox(file = PATHS.outbox) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    const blocks = [...text.matchAll(/```text\n([\s\S]*?)```/g)].map((match) => match[1].trim());
    const pending = blocks.filter((block) => block && !block.startsWith('(empty'));
    return {
      armed: pending.length > 0,
      blockCount: blocks.length,
      pendingBlocks: pending.length,
      command: pending[0] ? pending[0].split('\n')[0].trim() : null,
      bytes: text.length,
    };
  } catch {
    return { armed: false, blockCount: 0, pendingBlocks: 0, command: null, bytes: 0, missing: true };
  }
}

export function resolveTarget({
  sessions = PATHS.sessions,
  root = ROOT,
  peerSessionId = CONFIG.intercom?.peerSessionId ?? null,
  self = process.env.SIDECAR_SELF_SESSION ?? process.env.PI_SESSION_FILE,
  override = PATHS.target,
} = {}) {
  if (override) return { file: override, cwd: root };
  const candidates = [];
  for (const dir of fs.readdirSync(sessions)) {
    const full = path.join(sessions, dir);
    let names;
    try {
      names = fs.readdirSync(full).filter((name) => name.endsWith('.jsonl'));
    } catch {
      continue;
    }
    for (const name of names) {
      const file = path.join(full, name);
      if (self && path.resolve(file) === path.resolve(self)) continue;
      candidates.push({ file, mtimeMs: fs.statSync(file).mtimeMs, cwd: null });
    }
  }
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const inProject = candidates.filter((candidate) => {
    const cwd = readHeaderCwd(candidate.file);
    candidate.cwd = cwd;
    return cwd && path.resolve(cwd) === root;
  });
  // The configured peer id wins: newest-file wins only picks the sidecar's own session, because that
  // file is written on every sidecar turn (found 2026-12-06, the watcher watched itself).
  if (peerSessionId) {
    const hit = inProject.find((candidate) => path.basename(candidate.file).includes(peerSessionId));
    if (hit) return hit;
  }
  return inProject[0] ?? null;
}

/**
 * Digest of every report the sidecar owns. The reports are the reviewer's evidence trail: nothing but
 * the sidecar writes them, so a hash that moves without the sidecar writing is evidence of its own.
 * Returns `{ name: sha256 }`.
 */
export function reportDigests(dir = PATHS.reports) {
  const digests = {};

  let names;

  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.md'));
  } catch {
    return digests;
  }

  for (const name of names.sort()) {
    try {
      digests[name] = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, name))).digest('hex');
    } catch {
      // a report removed between listing and reading is reported as removed on the next tick
    }
  }

  return digests;
}

/** Compare two digest maps. Returns `[{ name, kind: 'added'|'changed'|'removed', from, to }]`. */
export function reportChanges(dir = PATHS.reports, previous = {}) {
  const current = reportDigests(dir);
  const changes = [];

  for (const [name, hash] of Object.entries(current)) {
    if (previous[name] === undefined) changes.push({ name, kind: 'added', from: null, to: hash });
    else if (previous[name] !== hash) changes.push({ name, kind: 'changed', from: previous[name], to: hash });
  }

  for (const [name, hash] of Object.entries(previous)) {
    if (current[name] === undefined) changes.push({ name, kind: 'removed', from: hash, to: null });
  }

  return changes;
}

function readSeal() {
  try {
    return JSON.parse(fs.readFileSync(PATHS.sealed, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Who may act right now. The token is DERIVED, never claimed: the watcher reads the peer's session and
 * says who holds the turn. A claimed lock can be left behind by a crash; a derived one cannot, because
 * the thing it is derived from is the peer's own activity.
 *
 *   peer    the peer is writing records: only it may act
 *   sidecar it has been quiet for the idle threshold: only the sidecar may verify
 *   nobody  there is no target session
 */
/**
 * Read a declared hold out of a message: `intent: <what>, hold <n> min`. The peer's declaration is
 * the only signal that exists while it edits without writing records, and an edit that takes eight
 * minutes would otherwise hand the turn to the reviewer halfway through.
 */
export function parseIntent(text) {
  if (typeof text !== 'string') return null;

  const match = text.match(/intent:\s*([^\n]*?)[,\s]+hold\s+(\d+)\s*min/i);

  if (!match) return null;

  return { what: match[1].trim(), holdMinutes: Number(match[2]), expiresAt: Date.now() + Number(match[2]) * 60000 };
}

/** The last `intent: … hold N min` the peer sent over intercom, if it is still live. */
export function lastDeclaration(file) {
  try {
    const { size } = fs.statSync(file);
    const start = Math.max(0, size - TAIL_BYTES);
    const fd = fs.openSync(file, 'r');
    let text;

    try {
      const buf = Buffer.alloc(size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      text = buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }

    const lines = text.split('\n').filter(Boolean);

    for (let i = lines.length - 1; i >= 0; i -= 1) {
      let record;

      try {
        record = JSON.parse(lines[i]);
      } catch {
        continue;
      }

      for (const block of record?.message?.content ?? []) {
        if (block?.type !== 'toolCall' || block.name !== 'intercom_send') continue;

        const parsed = parseIntent(block.arguments?.message ?? '');

        if (parsed && parsed.expiresAt > Date.now()) return parsed;
      }
    }
  } catch {
    // no session to read
  }

  return null;
}

export function turnFor({ state, quietSeconds = 0, lastWriteAt = null, lock = null, declaration = null } = {}) {
  // The peer's lock outranks the derived state: a suite or a render writes nothing to the session, so
  // "quiet" would hand me the turn while its run is still going. The lock is the only evidence that
  // exists during a silent run, which is why it is an input here and not only a barrier there.
  if (lock && lock.owner) {
    const holder = lock.owner === 'sidecar' ? 'sidecar' : 'peer';
    return { holder, since: null, reason: `run in progress: ${lock.command || '(no command)'} (${lock.owner})` };
  }

  // A live declaration outranks quiet for the same reason the lock does: the peer said it is working,
  // and an editor that stops writing for two minutes is still editing.
  if (declaration && declaration.expiresAt > Date.now()) {
    return { holder: 'peer', since: lastWriteAt, reason: `declared: ${declaration.what} (hold ${declaration.holdMinutes} min)` };
  }

  if (state === 'idle') {
    return { holder: 'sidecar', since: lastWriteAt, reason: `peer quiet for ${Math.round(quietSeconds)}s` };
  }

  if (state === 'active') {
    return { holder: 'peer', since: lastWriteAt, reason: 'peer is writing' };
  }

  return { holder: 'nobody', since: null, reason: 'no target session' };
}

function readBusy() {
  try {
    const lock = JSON.parse(fs.readFileSync(PATHS.busy, 'utf8'));

    return lock && lock.owner ? lock : null;
  } catch {
    return null;
  }
}

let turnSeen = null;

function writeTurn(turn) {
  const payload = { ...turn, updatedAt: new Date().toISOString(), pid: process.pid };
  // The reason is part of the state: "peer" because it is writing and "peer" because its suite holds
  // the lock are different facts, and the reader needs the second one to decide whether to start.
  const key = `${turn.holder}|${turn.reason}`;

  if (turnSeen === key) {
    return;
  }

  const moved = turnSeen === null || turnSeen.split('|')[0] !== turn.holder;

  turnSeen = key;
  fs.writeFileSync(PATHS.turn, JSON.stringify(payload, null, 2) + '\n');

  if (moved) {
    log(`TURN ${turn.holder} — ${turn.reason}`);
  }
}

export function readWatermark(file = PATHS.watermark) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** True when the target wrote records the sidecar has not verified yet. */
export function unverifiedWork(lastRecord, watermark) {
  if (!lastRecord || !lastRecord.id) return false;
  return !watermark || watermark.lastRecordId !== lastRecord.id;
}

const LOCK = PATHS.lock;

/** One watcher per project: two daemons race on idle-state.json and watcher.log. */
function acquireLock() {
  try {
    const owner = Number(fs.readFileSync(LOCK, 'utf8').trim());
    if (owner && owner !== process.pid) {
      try {
        process.kill(owner, 0);
        log(`START REFUSED pid=${process.pid}: watcher already running (pid ${owner})`);
        return false;
      } catch {
        /* stale lock, take it */
      }
    }
  } catch {
    /* no lock yet */
  }
  fs.writeFileSync(LOCK, String(process.pid) + '\n');
  return true;
}

function releaseLock() {
  try {
    const owner = Number(fs.readFileSync(LOCK, 'utf8').trim());
    if (owner === process.pid) fs.unlinkSync(LOCK);
  } catch {
    /* nothing to release */
  }
}

const state = { target: null, idleSince: null, lastState: null, lastOutbox: null, warnedBlocks: false, stalledSince: null, reportedStall: false };

function writeState(payload) {
  fs.writeFileSync(PATHS.state, JSON.stringify(payload, null, 2) + '\n');
  writeTurn(turnFor({
    state: payload.state,
    quietSeconds: payload.target?.quietSeconds ?? 0,
    lastWriteAt: payload.target?.lastWriteAt ?? null,
    lock: readBusy(),
    declaration: payload.target?.file ? lastDeclaration(payload.target.file) : null,
  }));
}

let lastWakeAt = 0;

/** Optional: run a command when idle starts, so the reviewer chat can be opened without the owner.
 *  Disabled by default (`wake.command: null` in config.json). Cooldown avoids a wake per tick. */
function maybeWake() {
  const wake = CONFIG.wake ?? {};
  if (!wake.command) return;
  const cooldownMs = (wake.cooldownSeconds ?? 300) * 1000;
  if (Date.now() - lastWakeAt < cooldownMs) return;
  lastWakeAt = Date.now();
  import('node:child_process')
    .then(({ spawn }) => {
      const child = spawn(wake.command, { shell: true, detached: true, stdio: 'ignore', cwd: ROOT });
      child.unref();
      log(`WAKE ${wake.command}`);
    })
    .catch((error) => log(`WAKE FAILED ${error.message}`));
}

export function tick() {
  if (!state.target || !fs.existsSync(state.target.file)) state.target = resolveTarget();
  const outbox = readOutbox();
  const armedKey = `${outbox.armed}:${outbox.pendingBlocks}`;
  if (armedKey !== state.lastOutbox) {
    if (outbox.armed) log(`OUTBOX ARMED blocks=${outbox.pendingBlocks} command=${outbox.command}`);
    else if (state.lastOutbox !== null) log('OUTBOX CONSUMED (empty placeholder)');
    state.lastOutbox = armedKey;
  }
  const seal = readSeal();
  const changes = seal ? reportChanges(PATHS.reports, seal) : [];
  for (const change of changes) {
    const detail = change.kind === 'changed' ? ` ${change.from.slice(0, 12)}->${change.to.slice(0, 12)}` : '';
    log(`REPORT ${change.kind.toUpperCase()} ${change.name}${detail}`);
  }
  const sealed = reportDigests(PATHS.reports);
  if (JSON.stringify(sealed) !== JSON.stringify(seal ?? {})) {
    fs.writeFileSync(PATHS.sealed, JSON.stringify(sealed, null, 2) + '\n');
  }

  if (outbox.blockCount > 1 && !state.warnedBlocks) {
    state.warnedBlocks = true;
    log(`OUTBOX WARN ${outbox.blockCount} fenced blocks: a poller that reads every block sees the placeholder and misses the command`);
  }

  if (!state.target) {
    if (state.lastState !== 'no-target') {
      log('no session file for this project');
      state.lastState = 'no-target';
      writeState({ updatedAt: new Date().toISOString(), state: 'no-target', projectRoot: ROOT, outbox });
    }
    return;
  }

  const stat = fs.statSync(state.target.file);
  const quietMs = Date.now() - stat.mtimeMs;
  const idle = quietMs >= QUIET_MS;
  const mode = idle ? 'idle' : 'active';

  if (mode === 'idle' && state.idleSince === null) {
    state.idleSince = new Date(stat.mtimeMs).toISOString();
    const last = describe(readLastRecord(state.target.file));
    log(`IDLE ${path.basename(state.target.file)} quiet=${Math.round(quietMs / 1000)}s last=${last.type}/${last.role ?? '-'}`);
    maybeWake();
  }
  if (mode === 'active') state.idleSince = null;

  if (mode !== state.lastState) {
    state.lastState = mode;
    if (mode === 'active') log(`ACTIVE ${path.basename(state.target.file)}`);
  }

  // Delivery health: an armed outbox while the target sits idle means no poller is running.
  const stalled = idle && outbox.armed && quietMs >= STALL_MS;
  if (stalled && !state.reportedStall) {
    state.reportedStall = true;
    state.stalledSince = new Date().toISOString();
    log(`DELIVERY STALLED command=${outbox.command} idleFor=${Math.round(quietMs / 1000)}s: armed but nobody polled`);
  }
  if (!outbox.armed || !idle) {
    state.reportedStall = false;
    state.stalledSince = null;
  }

  const lastRecord = readLastRecord(state.target.file);
  const last = describe(lastRecord);
  const watermark = readWatermark();
  const unverified = unverifiedWork(lastRecord, watermark);

  writeState({
    updatedAt: new Date().toISOString(),
    state: mode,
    projectRoot: ROOT,
    target: {
      file: state.target.file,
      sessionId: path.basename(state.target.file).replace(/^.*_/, '').replace(/\.jsonl$/, ''),
      lastWriteAt: new Date(stat.mtimeMs).toISOString(),
      quietSeconds: Math.round(quietMs / 1000),
      lastRecord: last,
      lastRecordId: lastRecord?.id ?? null,
    },
    idleSince: state.idleSince,
    idleThresholdSeconds: QUIET_MS / 1000,
    outbox,
    work: {
      unverified,
      lastRecordId: lastRecord?.id ?? null,
      watermark: watermark ? { lastRecordId: watermark.lastRecordId, verifiedAt: watermark.verifiedAt } : null,
    },
    delivery: {
      stalled,
      stalledSince: state.stalledSince,
      armedCommand: outbox.armed ? outbox.command : null,
      stallThresholdSeconds: STALL_MS / 1000,
    },
    startedWith: process.pid,
  });
}

async function main() {
  if (process.argv.includes('--detach')) {
    const { spawn } = await import('node:child_process');
    // The launcher's session must be excluded explicitly: without it the daemon picks the newest
    // file in the project, which is the sidecar's own session on every sidecar turn (found 2026-12-06).
    const env = { ...process.env };
    if (!env.SIDECAR_SELF_SESSION && env.PI_SESSION_FILE) env.SIDECAR_SELF_SESSION = env.PI_SESSION_FILE;
    delete env.PI_SESSION_FILE;
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], { detached: true, stdio: 'ignore', cwd: ROOT, env });
    child.unref();
    console.log(`watcher started: pid ${child.pid}`);
    return;
  }
  if (!acquireLock()) return;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { releaseLock(); process.exit(0); });
  process.on('exit', releaseLock);
  log(`START pid=${process.pid} project=${ROOT} quiet=${QUIET_MS / 1000}s stall=${STALL_MS / 1000}s`);
  tick();
  setInterval(tick, TICK_MS);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}
