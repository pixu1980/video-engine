/**
 * The plan index stays a true index (security item S11, plan step WS2-T1).
 *
 * `docs/plans/plan-of-plans.md` is the single entry point: a persona trio that is missing from it is a
 * trio nobody will read, and a blocking edge that is missing from it is work that lands late without
 * anybody noticing. The shell loop in that file does this by hand; this test makes it a gate.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const INDEX = path.join(ROOT, 'docs', 'plans', 'plan-of-plans.md');

/** File names of the audit and review folders. */
function trioFiles() {
  return ['audits', 'reviews'].flatMap((folder) => fs.readdirSync(path.join(ROOT, 'docs', folder)).filter((name) => name.endsWith('.md')));
}

/** File names of the persona plans, the role-named ones. */
function personaPlans() {
  return fs.readdirSync(path.join(ROOT, 'docs', 'plans'))
    .filter((name) => name.endsWith('.md') && !name.startsWith('_') && name !== 'plan-of-plans.md');
}

test('every trio file appears in the index', () => {
  const index = fs.readFileSync(INDEX, 'utf8');
  const missing = trioFiles().filter((name) => !index.includes(name));

  assert.deepEqual(missing, [], 'a trio file nobody indexes is a trio nobody reads');
});

test('every persona plan appears in the index', () => {
  const index = fs.readFileSync(INDEX, 'utf8');
  const missing = personaPlans().filter((name) => !index.includes('(' + name + ')'));

  assert.deepEqual(missing, [], 'a persona plan must be reachable from the table');
});

test('every persona plan names the audit date it descends from', () => {
  // A persona plan is a snapshot. Without its date nobody can tell whether an item is a finding or a memory:
  // five items were already satisfied when their turn came, and each one cost a batch to discover.
  const undated = [];

  for (const name of personaPlans()) {
    const plan = fs.readFileSync(path.join(ROOT, 'docs', 'plans', name), 'utf8');
    const audit = fs.readFileSync(path.join(ROOT, 'docs', 'audits', name), 'utf8');
    const planDate = /^- \*\*Audit date\*\*: (\d{4}-\d{2}-\d{2})$/m.exec(plan)?.[1] ?? null;
    const auditDate = /^- \*\*Date\*\*: (\d{4}-\d{2}-\d{2})$/m.exec(audit)?.[1] ?? null;

    if (planDate === null) {
      undated.push(name + ': no audit date in the plan header');
    } else if (planDate !== auditDate) {
      undated.push(name + ': plan says ' + planDate + ', its audit says ' + auditDate);
    }
  }

  assert.deepEqual(undated, [], 'the plan and its audit must agree on the date the snapshot was taken');
});

test('the security trio is a row with its blocking edges', () => {
  const index = fs.readFileSync(INDEX, 'utf8');
  const row = index.split('\n').find((line) => line.startsWith('| security |'));

  assert.ok(row, 'the security row exists');
  assert.match(row, /WS6/, 'the row says it blocks the shell');
  assert.match(row, /WS7/, 'the row says it blocks the sources step');
  // The edges that governed the work at cycle 19, now written down where a reader finds them.
  assert.match(index, /Depends on: WS6 <- security S1, S2, S3/);
  assert.match(index, /Depends on: WS7 <- security S1, S6/);
});

test('the index counts what the plans count', () => {
  // The table lists "open findings" per role. A number nobody recomputes is a number that drifts, so
  // the test compares it with the plan file it describes.
  const index = fs.readFileSync(INDEX, 'utf8');

  for (const role of ['architect', 'privacy', 'security', 'oss']) {
    const row = index.split('\n').find((line) => line.startsWith('| ' + role + ' |'));

    assert.ok(row, role + ' has a row');
    const cells = row.split('|').map((cell) => cell.trim());
    const claimed = Number(cells[5]);
    const plan = fs.readFileSync(path.join(ROOT, 'docs', 'plans', role + '.md'), 'utf8');
    const open = (plan.match(/^- \[ \] \*\*/gm) || []).length;

    assert.equal(claimed, open, role + ': the index says ' + claimed + ' open findings, the plan has ' + open + '. Ticking a plan line means updating this table in the same edit.');
  }
});
