/**
 * Tests for the sidecar watcher (docs/sidecar/watch.mjs).
 *
 * Two layers:
 *   1. readOutbox() on fixtures: the outbox contract, including the two-block case that swallowed a
 *      delivery in cycle 2.
 *   2. end-to-end: spawn watch.mjs with fixture paths through env overrides, prove the transitions
 *      are written to the state file and the log (armed, consumed, stalled).
 *
 * Everything it writes stays inside docs/sidecar/fixtures/.
 *
 *   node --test docs/sidecar/test-watcher.mjs
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const FIXTURES = path.join(HERE, 'fixtures');

const ARMED = ['# Outbox', '', '```text', '/rule-next', '', 'Cycle 3 scope: continue.', '```', ''].join('\n');
const EMPTY_EM = ['# Outbox', '', '```text', '(empty — nothing pending)', '```', ''].join('\n');
const EMPTY_ASCII = ['# Outbox', '', '```text', '(empty - nothing pending)', '```', ''].join('\n');
const TWO_BLOCKS = ['# Outbox', '', '```text', '/rule-next', '```', '', '```text', '(empty — nothing pending)', '```', ''].join('\n');

fs.mkdirSync(FIXTURES, { recursive: true });
const fixture = (name, body) => {
  const file = path.join(FIXTURES, name);
  fs.writeFileSync(file, body);
  return file;
};

const mod = await import(pathToFileURL(path.join(HERE, 'watch.mjs')).href);

test('the watcher exports readOutbox so the contract is testable', () => {
  assert.equal(typeof mod.readOutbox, 'function');
});

test('an armed block is reported with its command', () => {
  const state = mod.readOutbox(fixture('outbox-armed.md', ARMED));
  assert.equal(state.armed, true);
  assert.equal(state.blockCount, 1);
  assert.equal(state.command, '/rule-next');
});

test('the em-dash placeholder counts as empty', () => {
  const state = mod.readOutbox(fixture('outbox-empty-em.md', EMPTY_EM));
  assert.equal(state.armed, false);
});

test('the ascii placeholder counts as empty', () => {
  const state = mod.readOutbox(fixture('outbox-empty-ascii.md', EMPTY_ASCII));
  assert.equal(state.armed, false);
});

test('a second block does not hide the command, and it is counted', () => {
  const state = mod.readOutbox(fixture('outbox-two-blocks.md', TWO_BLOCKS));
  assert.equal(state.armed, true, 'the armed block must win');
  assert.equal(state.blockCount, 2, 'a poller that reads every block must be warned');
});

test('a missing file is not armed and says so', () => {
  const state = mod.readOutbox(path.join(FIXTURES, 'does-not-exist.md'));
  assert.equal(state.armed, false);
  assert.equal(state.missing, true);
});

test('end to end: armed, then consumed, both written to state and log', async (t) => {
  const outbox = path.join(FIXTURES, 'e2e-outbox.md');
  const stateFile = path.join(FIXTURES, 'e2e-state.json');
  const logFile = path.join(FIXTURES, 'e2e-watcher.log');
  const target = path.join(FIXTURES, 'e2e-session.jsonl');
  for (const stale of [stateFile, logFile]) fs.rmSync(stale, { force: true });
  fs.writeFileSync(outbox, ARMED);
  fs.writeFileSync(
    target,
    JSON.stringify({ type: 'session', version: 3, id: 'fixture', cwd: ROOT, timestamp: new Date().toISOString() }) +
      '\n' +
      JSON.stringify({ type: 'message', timestamp: new Date().toISOString(), message: { role: 'assistant', content: [] } }) +
      '\n',
  );

  const child = spawn(
    process.execPath,
    [path.join(HERE, 'watch.mjs')],
    {
      env: {
        ...process.env,
        SIDECAR_OUTBOX: outbox,
        SIDECAR_STATE: stateFile,
        SIDECAR_LOG: logFile,
        SIDECAR_TARGET: target,
        SIDECAR_QUIET_MS: '1500',
        SIDECAR_TICK_MS: '200',
        SIDECAR_LOCK: path.join(FIXTURES, 'e2e-watch.pid'),
        SIDECAR_WATERMARK: path.join(FIXTURES, 'e2e-none.json'),
      },
      stdio: 'ignore',
    },
  );
  t.after(() => child.kill());

  const readState = () => {
    try {
      return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    } catch {
      return null;
    }
  };
  const readLog = () => (fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '');
  const waitFor = async (predicate, label, timeoutMs = 8000) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (predicate()) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`timeout waiting for ${label}. state=${JSON.stringify(readState())} log=${readLog()}`);
  };

  await waitFor(() => readState()?.outbox?.armed === true, 'the armed state');
  assert.equal(readState().outbox.command, '/rule-next');
  await waitFor(() => readLog().includes('OUTBOX ARMED'), 'OUTBOX ARMED in the log');
  await waitFor(() => readState()?.state === 'idle', 'the idle state');

  fs.writeFileSync(outbox, EMPTY_EM);
  await waitFor(() => readState()?.outbox?.armed === false, 'the consumed state');
  await waitFor(() => readLog().includes('OUTBOX CONSUMED'), 'OUTBOX CONSUMED in the log');

  assert.match(readLog(), /IDLE .*quiet=/);
});

test('end to end: an armed outbox on an idle target is reported as a stalled delivery', async (t) => {
  const outbox = path.join(FIXTURES, 'stall-outbox.md');
  const stateFile = path.join(FIXTURES, 'stall-state.json');
  const logFile = path.join(FIXTURES, 'stall-watcher.log');
  for (const stale of [stateFile, logFile]) fs.rmSync(stale, { force: true });
  fs.writeFileSync(outbox, ARMED);

  const child = spawn(process.execPath, [path.join(HERE, 'watch.mjs')], {
    env: {
      ...process.env,
      SIDECAR_OUTBOX: outbox,
      SIDECAR_STATE: stateFile,
      SIDECAR_LOG: logFile,
      SIDECAR_TARGET: path.join(FIXTURES, 'e2e-session.jsonl'),
      SIDECAR_QUIET_MS: '500',
      SIDECAR_TICK_MS: '200',
      SIDECAR_STALL_MS: '1000',
      SIDECAR_LOCK: path.join(FIXTURES, 'stall-watch.pid'),
    },
    stdio: 'ignore',
  });
  t.after(() => child.kill());

  const started = Date.now();
  let log = '';
  while (Date.now() - started < 8000) {
    log = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
    if (log.includes('DELIVERY STALLED')) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.match(log, /DELIVERY STALLED/);
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  assert.equal(state.delivery.stalled, true);
  assert.equal(state.delivery.armedCommand, '/rule-next');
});

test('readWatermark returns null when no verification happened yet', () => {
  assert.equal(mod.readWatermark(path.join(FIXTURES, 'no-watermark.json')), null);
});

test('unverifiedWork is true only when the target moved past the watermark', () => {
  const watermark = { lastRecordId: 'rec-1', verifiedAt: '2026-12-06T00:00:00.000Z' };
  assert.equal(mod.unverifiedWork({ id: 'rec-1' }, watermark), false);
  assert.equal(mod.unverifiedWork({ id: 'rec-2' }, watermark), true);
  assert.equal(mod.unverifiedWork({ id: 'rec-2' }, null), true);
  assert.equal(mod.unverifiedWork(null, watermark), false);
});

test('end to end: the state reports unverified work against the watermark', async (t) => {
  const outbox = path.join(FIXTURES, 'wm-outbox.md');
  const stateFile = path.join(FIXTURES, 'wm-state.json');
  const logFile = path.join(FIXTURES, 'wm-watcher.log');
  const target = path.join(FIXTURES, 'wm-session.jsonl');
  const watermark = path.join(FIXTURES, 'wm-watermark.json');
  for (const stale of [stateFile, logFile]) fs.rmSync(stale, { force: true });
  fs.writeFileSync(outbox, EMPTY_EM);
  fs.writeFileSync(
    target,
    JSON.stringify({ type: 'session', version: 3, id: 'fixture', cwd: ROOT, timestamp: new Date().toISOString() }) +
      '\n' +
      JSON.stringify({ type: 'message', id: 'rec-2', timestamp: new Date().toISOString(), message: { role: 'assistant', content: [] } }) +
      '\n',
  );
  fs.writeFileSync(watermark, JSON.stringify({ lastRecordId: 'rec-1', verifiedAt: '2026-12-06T00:00:00.000Z' }));

  const child = spawn(process.execPath, [path.join(HERE, 'watch.mjs')], {
    env: {
      ...process.env,
      SIDECAR_OUTBOX: outbox,
      SIDECAR_STATE: stateFile,
      SIDECAR_LOG: logFile,
      SIDECAR_WATERMARK: watermark,
      SIDECAR_LOCK: path.join(FIXTURES, 'wm-watch.pid'),
      SIDECAR_TARGET: target,
    },
    stdio: 'ignore',
  });
  t.after(() => child.kill());

  const started = Date.now();
  let state = null;
  while (Date.now() - started < 8000) {
    try {
      state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      if (state?.work) break;
    } catch {
      /* not written yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(state.work.unverified, true, 'the target has one record the sidecar never verified');
  assert.equal(state.work.lastRecordId, 'rec-2');
  assert.equal(state.work.watermark.lastRecordId, 'rec-1');
});

test('resolveTarget prefers the configured peer id and never returns the sidecar itself', () => {
  const dir = path.join(FIXTURES, 'sessions');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'proj'), { recursive: true });
  const mk = (name, id) =>
    fs.writeFileSync(
      path.join(dir, 'proj', name),
      JSON.stringify({ type: 'session', version: 3, id, cwd: ROOT, timestamp: new Date().toISOString() }) + '\n',
    );
  mk('2026-12-05_aaaa1111.jsonl', 'aaaa1111');
  mk('2026-12-06_bbbb2222.jsonl', 'bbbb2222'); // newest, must not win over the configured peer

  const configured = mod.resolveTarget({ sessions: dir, root: ROOT, peerSessionId: 'aaaa1111', self: null });
  assert.match(configured.file, /aaaa1111/, 'the configured peer id is authoritative');

  const notSelf = mod.resolveTarget({ sessions: dir, root: ROOT, peerSessionId: null, self: path.join(dir, 'proj', '2026-12-06_bbbb2222.jsonl') });
  assert.match(notSelf.file, /aaaa1111/, 'without a configured id, the newest file that is not self');
});

test('reportChanges names an edited report with both hashes', () => {
  const dir = path.join(FIXTURES, 'reports');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'a.md'), '# A\n');
  fs.writeFileSync(path.join(dir, 'b.md'), '# B\n');
  const sealed = mod.reportDigests(dir);
  assert.equal(Object.keys(sealed).length, 2);

  fs.writeFileSync(path.join(dir, 'a.md'), '# A rewritten\n');
  fs.writeFileSync(path.join(dir, 'c.md'), '# C\n');
  fs.rmSync(path.join(dir, 'b.md'));

  const changes = mod.reportChanges(dir, sealed).sort((x, y) => x.name.localeCompare(y.name));
  assert.deepEqual(changes.map((c) => [c.name, c.kind]), [
    ['a.md', 'changed'],
    ['b.md', 'removed'],
    ['c.md', 'added'],
  ]);
  assert.notEqual(changes[0].from, changes[0].to);
});

test('reportChanges is empty when nothing moved', () => {
  const dir = path.join(FIXTURES, 'reports-stable');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'a.md'), '# A\n');
  const sealed = mod.reportDigests(dir);
  assert.deepEqual(mod.reportChanges(dir, sealed), []);
});

test('end to end: the watcher logs a report that changed under it', async (t) => {
  const outbox = path.join(FIXTURES, 'ri-outbox.md');
  const stateFile = path.join(FIXTURES, 'ri-state.json');
  const logFile = path.join(FIXTURES, 'ri-watcher.log');
  const reports = path.join(FIXTURES, 'ri-reports');
  const sealedFile = path.join(FIXTURES, 'ri-sealed.json');
  for (const stale of [stateFile, logFile, sealedFile]) fs.rmSync(stale, { force: true });
  fs.rmSync(reports, { recursive: true, force: true });
  fs.mkdirSync(reports, { recursive: true });
  fs.writeFileSync(path.join(reports, 'cycle.md'), '# Cycle\noriginal\n');
  fs.writeFileSync(outbox, EMPTY_EM);

  const child = spawn(process.execPath, [path.join(HERE, 'watch.mjs')], {
    env: {
      ...process.env,
      SIDECAR_OUTBOX: outbox,
      SIDECAR_STATE: stateFile,
      SIDECAR_LOG: logFile,
      SIDECAR_REPORTS: reports,
      SIDECAR_SEALED: sealedFile,
      SIDECAR_TARGET: path.join(FIXTURES, 'e2e-session.jsonl'),
      SIDECAR_LOCK: path.join(FIXTURES, 'ri-watch.pid'),
      SIDECAR_TICK_MS: '200',
    },
    stdio: 'ignore',
  });
  t.after(() => child.kill());

  const waitFor = async (predicate, label, timeoutMs = 8000) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (predicate()) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`timeout waiting for ${label}`);
  };

  await waitFor(() => fs.existsSync(sealedFile), 'the seal file');
  fs.writeFileSync(path.join(reports, 'cycle.md'), '# Cycle\nOVERWRITTEN BY SOMEONE ELSE\n');
  await waitFor(() => fs.readFileSync(logFile, 'utf8').includes('REPORT CHANGED cycle.md'), 'REPORT CHANGED');
});

test('turnFor gives the peer the turn while it writes, and the sidecar once it is idle', () => {
  const active = mod.turnFor({ state: 'active', quietSeconds: 3, lastWriteAt: '2026-12-06T19:00:00.000Z' });
  assert.equal(active.holder, 'peer');
  assert.match(active.reason, /writing/);

  const idle = mod.turnFor({ state: 'idle', quietSeconds: 140, lastWriteAt: '2026-12-06T19:00:00.000Z' });
  assert.equal(idle.holder, 'sidecar');
  assert.match(idle.reason, /quiet/);

  const none = mod.turnFor({ state: 'no-target', quietSeconds: 0, lastWriteAt: null });
  assert.equal(none.holder, 'nobody');
});

test('end to end: turn.json is written with the holder the state implies', async (t) => {
  const outbox = path.join(FIXTURES, 'turn-outbox.md');
  const stateFile = path.join(FIXTURES, 'turn-state.json');
  const logFile = path.join(FIXTURES, 'turn-watcher.log');
  const turnFile = path.join(FIXTURES, 'turn.json');
  fs.writeFileSync(outbox, EMPTY_EM);
  for (const stale of [stateFile, logFile, turnFile]) fs.rmSync(stale, { force: true });

  const child = spawn(process.execPath, [path.join(HERE, 'watch.mjs')], {
    env: {
      ...process.env,
      SIDECAR_OUTBOX: outbox,
      SIDECAR_STATE: stateFile,
      SIDECAR_LOG: logFile,
      SIDECAR_TURN: turnFile,
      SIDECAR_TARGET: path.join(FIXTURES, 'e2e-session.jsonl'),
      SIDECAR_LOCK: path.join(FIXTURES, 'turn-watch.pid'),
      SIDECAR_QUIET_MS: '300',
      SIDECAR_TICK_MS: '100',
    },
    stdio: 'ignore',
  });
  t.after(() => child.kill());

  const started = Date.now();
  while (Date.now() - started < 8000) {
    if (fs.existsSync(turnFile)) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const turn = JSON.parse(fs.readFileSync(turnFile, 'utf8'));
  assert.ok(['peer', 'sidecar'].includes(turn.holder), `holder was ${turn.holder}`);
  assert.ok(fs.readFileSync(logFile, 'utf8').includes('TURN '), 'the handoff is logged');
});

test('a run in progress keeps the turn with its owner, even while the peer writes nothing', () => {
  const quietButRunning = mod.turnFor({
    state: 'idle',
    quietSeconds: 140,
    lastWriteAt: '2026-12-06T19:00:00.000Z',
    lock: { owner: 'worker', command: 'pnpm test' },
  });
  assert.equal(quietButRunning.holder, 'peer', 'silence is not idle when a run is holding the lock');
  assert.match(quietButRunning.reason, /pnpm test/);

  const mine = mod.turnFor({
    state: 'active',
    quietSeconds: 2,
    lastWriteAt: '2026-12-06T19:00:00.000Z',
    lock: { owner: 'sidecar', command: 'pnpm lint' },
  });
  assert.equal(mine.holder, 'sidecar');
  assert.match(mine.reason, /pnpm lint/);
});

test('parseIntent reads a declared hold, and rejects prose that is not one', () => {
  const parsed = mod.parseIntent('intent: guardrail fold on render.mjs, hold 25 min.');
  assert.equal(parsed.holdMinutes, 25);
  assert.match(parsed.what, /guardrail fold/);

  assert.equal(mod.parseIntent('no declaration here'), null);
  assert.equal(mod.parseIntent('intent: something, hold soon'), null);
});

test('a live declaration keeps the turn with the peer even when it stops writing', () => {
  const declared = mod.turnFor({
    state: 'idle',
    quietSeconds: 400,
    lastWriteAt: '2026-12-06T19:00:00.000Z',
    declaration: { what: 'guardrail fold', holdMinutes: 25, expiresAt: Date.now() + 600000 },
  });
  assert.equal(declared.holder, 'peer', 'a declared hold outranks quiet');
  assert.match(declared.reason, /declared: guardrail fold/);

  const expired = mod.turnFor({
    state: 'idle',
    quietSeconds: 400,
    lastWriteAt: '2026-12-06T19:00:00.000Z',
    declaration: { what: 'guardrail fold', holdMinutes: 25, expiresAt: Date.now() - 1000 },
  });
  assert.equal(expired.holder, 'sidecar', 'an expired declaration stops holding');
});
