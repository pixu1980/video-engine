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

/** The session id a Claude Code file name carries, or the file name when it carries none. */
function idOf(file) {
  return path.basename(file, '.jsonl');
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

  for (const file of scan.files.slice(0, MAX_SESSIONS)) {
    const info = fs.statSync(file);
    const summary = summarise(file);

    sessions.push({
      id: idOf(file),
      events: summary.events,
      eventsTruncated: summary.events > MAX_EVENTS,
      last: summary.last,
      updated: info.mtimeMs,
    });
  }

  return {
    sessions,
    projects: options.projects ?? [],
    truncated: {
      files: scan.truncated,
      filesScanned: scan.scanned,
      filesSkipped: scan.skipped,
      sessions: scan.files.length > MAX_SESSIONS,
    },
  };
}
