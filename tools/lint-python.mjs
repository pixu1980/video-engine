// SPDX-License-Identifier: MIT
/**
 * Ruff, wherever it lives (release 0.2.0's first CI run).
 *
 * `pnpm lint` called `.venv/bin/ruff` directly, which is right on a developer machine and fatal on a runner: exit
 * 127, `sh: 1: .venv/bin/ruff: not found`. A lint script that only works where a virtualenv happens to exist is a
 * script that fails in the one place nobody can fix it locally.
 *
 * The resolver prefers the repository's virtualenv, falls back to a `ruff` on PATH, and says plainly when neither
 * exists rather than pretending the Python half passed.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCAL = path.join(ROOT, '.venv', 'bin', 'ruff');
const TARGETS = ['scripts', 'tools', 'tests'];

/** The ruff to run: the virtualenv's when it exists, otherwise the one on PATH, otherwise null. */
export function ruffPath() {
  if (fs.existsSync(LOCAL)) {
    return LOCAL;
  }

  const which = spawnSync('ruff', ['--version'], { encoding: 'utf8' });

  return which.status === 0 ? 'ruff' : null;
}

const ruff = ruffPath();

if (ruff === null) {
  console.error('lint: no ruff. Install the dev requirements: python -m pip install -r requirements-dev.txt');
  process.exit(2);
}

const result = spawnSync(ruff, ['check', ...TARGETS], { cwd: ROOT, stdio: 'inherit' });

process.exit(result.status ?? 1);
