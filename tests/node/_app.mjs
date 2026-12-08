/**
 * One Electron process for the whole suite (coordination rule: a test may not open more windows than
 * it needs). The broker is started by `tests/run.mjs`; a test file asks it for a scenario over a unix
 * socket and gets the same JSON the by-hand `SHELL_SELFTEST=… pnpm app` prints.
 *
 * Without the broker, a file run alone with `node --test` or on a machine without unix sockets, the
 * helper falls back to spawning one process per call, so a file stays runnable in isolation.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ELECTRON = path.join(ROOT, 'node_modules', '.bin', 'electron');
/** Electron's sandbox needs `chrome-sandbox` owned by root with mode 4755, which a CI runner does not provide. The
 *  flag is only added when CI is set, so a developer machine keeps the sandbox a real install has. */
const APP_ARGS = process.env.CI ? ['--no-sandbox', '.'] : ['.'];
const SOCKET = process.env.JSV_APP_SOCK || '';
let nextId = 1;

/** Ask the shared process for one scenario. */
function askBroker(socketPath, mode, options) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(socketPath);
    const id = nextId++;
    let buffered = '';
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error('the app broker did not answer in 150 s: ' + mode));
    }, 150000);

    socket.write(JSON.stringify({ id, mode, options }) + '\n');
    socket.on('data', (chunk) => {
      buffered += chunk.toString();

      const line = buffered.split('\n').find((row) => row.includes('"id":' + id + ','));

      if (!line) {
        return;
      }

      clearTimeout(timer);
      socket.destroy();
      const answer = JSON.parse(line);

      if (answer.ok) {
        resolve(answer.facts);
      } else {
        reject(new Error(answer.error));
      }
    });
    socket.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

/** Run one Electron process and read its JSON line, for the no-broker path. */
function spawnOnce(mode, options) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, SHELL_SELFTEST: mode === 'scaffold' ? '1' : mode };

    if (options.slug) {
      env.SHELL_SELFTEST_PROJECT = options.slug;
    }

    if (options.url) {
      env.SHELL_SELFTEST_URL = options.url;
    }

    if (options.createProject) {
      env.SHELL_SELFTEST_NEW_PROJECT = options.createProject;
    }

    if (options.runJob) {
      env.SHELL_SELFTEST_JOB = '1';
    }

    if (options.keep) {
      env.SHELL_SELFTEST_KEEP = '1';
    }

    const child = spawn(ELECTRON, [...APP_ARGS], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('the shell did not answer in 150 s: ' + mode));
    }, 150000);

    const scan = () => {
      const line = output.split('\n').find((row) => row.startsWith('{') && row.includes('"mode"'));

      if (!line) {
        return false;
      }

      clearTimeout(timer);
      child.kill('SIGKILL');
      resolve(JSON.parse(line));

      return true;
    };

    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
      scan();
    });
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('close', () => {
      if (!scan()) {
        clearTimeout(timer);
        reject(new Error('the shell exited without a line: ' + output.slice(-400)));
      }
    });
  });
}

/** One scenario: through the broker when a suite is running, by spawning otherwise. */
export function call(mode, options = {}) {
  return SOCKET ? askBroker(SOCKET, mode, options) : spawnOnce(mode, options);
}

export { ROOT, ELECTRON };
