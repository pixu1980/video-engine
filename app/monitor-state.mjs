// SPDX-License-Identifier: MIT
/**
 * Monitor state for the app, computed once and sent over IPC (plan WS4; the data rule of the plan).
 *
 * The renderer cannot call the dashboard: `app/renderer/index.html` sets `connect-src 'none'`. So the main process
 * computes the state here and the renderer asks for it, which keeps one provider and no second HTTP client.
 *
 * The scan is `app/session-scan.mjs`, the same one the dashboard uses, so `filesScanned`, `filesSkipped` and
 * `truncated` are identical by construction rather than by agreement. This module adds only what the app shows: a
 * count of events per session file. It parses lines, it does not interpret them, and it applies no redaction — the
 * renderer's `sessionText` setting decides what a person sees.
 */
import fs from 'node:fs';
import path from 'node:path';
import { MAX_EVENTS, MAX_SESSIONS, scanSessionFiles } from './session-scan.mjs';

/** The session id, by the same rule the dashboard uses: the first path segment below the sessions root, so a subagent
 *  file belongs to the session that spawned it instead of inventing an id of its own. */
function idOf(file, root) {
  return path.relative(root, file).split(path.sep)[0].replace(/\.jsonl$/, '');
}

/** How many events a file holds, and its last timestamp. Lines that do not parse are skipped, not counted. */
function summarise(file) {
  let events = 0;
  let last = null;

  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) {
      continue;
    }

    try {
      const entry = JSON.parse(line);
      events += 1;

      if (entry.timestamp) {
        last = entry.timestamp;
      }
    } catch {
      // A half-written line at the tail of a session is normal: it is skipped, and the count says so by being lower.
    }
  }

  return { events, last };
}

/** The frames a project's storyboard holds, by the naming rule the renderer uses: `NN_Ts.png`. */
function storyboardOf(projectDir) {
  let names = [];

  try {
    names = fs.readdirSync(path.join(projectDir, 'storyboard')).filter((name) => /^\d\d_.*\.png$/.test(name)).sort();
  } catch {
    return [];
  }

  return names.map((name, index) => {
    const found = /_(\d+)s(\d+)/.exec(name);

    return { name, scene: index + 1, seconds: found ? Number(found[1] + '.' + found[2]) : null };
  });
}

/** Whether a project turned the synthetic-media note off. A text check, not a parse: the file is code. */
function disclosureOff(projectDir) {
  try {
    return /disclosure\s*:\s*false/.test(fs.readFileSync(path.join(projectDir, 'scenes.js'), 'utf8'));
  } catch {
    return false;
  }
}

/**
 * The state the monitor screen shows.
 *
 * @param {object} options - { sessionsDir, projects }.
 * @returns {{ sessions: object[], truncated: object, scan: object }} sessions newest first, within MAX_SESSIONS, and the
 *          truncation flags the scan computed.
 */
export function monitorState(options = {}) {
  const scan = scanSessionFiles({ sessionsDir: options.sessionsDir });
  const sessions = [];

  for (const file of scan.files) {
    const info = fs.statSync(file);
    const summary = summarise(file);

    sessions.push({
      id: idOf(file, options.sessionsDir),
      events: summary.events,
      eventsTruncated: summary.events > MAX_EVENTS,
      last: summary.last,
      updated: info.mtimeMs,
    });
  }

  // The order the dashboard shows: most recent activity first, by the last timestamp a line carried, then by mtime.
  sessions.sort((left, right) => String(right.last ?? '').localeCompare(String(left.last ?? '')) || right.updated - left.updated);

  return {
    sessions: sessions.slice(0, MAX_SESSIONS),
    projects: (options.projects ?? []).map((slug) => {
      const dir = options.videosDir ? path.join(options.videosDir, slug) : null;

      return {
        slug,
        storyboard: dir ? storyboardOf(dir) : [],
        disclosure: dir ? !disclosureOff(dir) : true,
      };
    }),
    truncated: {
      files: scan.truncated,
      filesScanned: scan.scanned,
      filesSkipped: scan.skipped,
      sessions: scan.files.length > MAX_SESSIONS,
    },
  };
}
