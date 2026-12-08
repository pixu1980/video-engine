/**
 * Run the shell once and read the JSON line it prints (plan steps WS6-T4, WS7-T3).
 *
 * Not `execFileSync`, and that is the point. The app spawns jobrun, jobrun spawns a render, the render
 * opens a browser: a stray grandchild inherits the pipe, so waiting for the pipe to close means
 * waiting for a browser that has nothing left to say. This reads the line the self check prints, then
 * terminates the shell. A run is over when the answer arrives, not when the last orphan exits.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ELECTRON = path.join(ROOT, 'node_modules', '.bin', 'electron');
/** Linux on CI has no root-owned chrome-sandbox setuid helper, so Electron aborts before it paints. One place decides
 *  it, so a new app test cannot reintroduce the failure by spawning Electron its own way. */
export const APP_ARGS = process.platform === 'linux' && process.env.CI ? ['--no-sandbox', '.'] : ['.'];
/** The environment the same decision implies, for helpers that use execFileSync. */
export const APP_ENV = process.platform === 'linux' && process.env.CI ? { ELECTRON_DISABLE_SANDBOX: '1' } : {};

/** Start the shell with the given environment; resolve with its parsed JSON line. */
export function runShell({ env = {}, timeout = 150000, expect = null } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(ELECTRON, [...APP_ARGS], {
      cwd: ROOT,
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    let settled = false;
    const timer = setTimeout(() => {
      finish(null, new Error('the shell did not answer in ' + timeout + ' ms: ' + output.slice(-400)));
    }, timeout);

    function finish(line, error) {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      child.kill('SIGKILL');

      if (error) {
        reject(error);

        return;
      }

      try {
        resolve(JSON.parse(line));
      } catch (parseError) {
        reject(new Error('the shell printed a line that is not JSON: ' + line.slice(0, 200)));
      }
    }

    function scan() {
      for (const row of output.split('\n')) {
        if (!row.startsWith('{') || (expect && !row.includes(expect))) {
          continue;
        }

        finish(row, null);

        return;
      }
    }

    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
      scan();
    });
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('close', () => {
      if (!settled) {
        finish(null, new Error('the shell exited without its JSON line: ' + output.slice(-600)));
      }
    });
    child.on('error', (error) => {
      finish(null, error);
    });
  });
}
