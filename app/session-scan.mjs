// SPDX-License-Identifier: MIT
/**
 * Which session files a surface may read (plan step WS4; the move the plan argues for).
 *
 * One implementation, two callers: the dashboard's `/api/state` and the app's monitor state. The precedent is
 * `app/projects.mjs`, and the reason is the whole night's record — two implementations of one rule drift, and a parity
 * test between copies proves they agree today, never that they stay equal.
 *
 * Four things this module deliberately does NOT do:
 *   - it does not read the environment: `sessionsDir` is a parameter, so a test does not have to mutate the process;
 *   - it does not log: it returns `skipped`, and each caller decides whether a skip is worth a line;
 *   - it does not apply display policy: no redaction, no `sessionText`, no truncation of message text, because a scan
 *     that shapes output makes two surfaces disagree about what a session contains;
 *   - it does not parse: parsing belongs to the caller, and the caps belong here.
 *
 * The constants travel with the scan, so both surfaces answer "is this complete?" with the same numbers.
 */
import fs from 'node:fs';
import path from 'node:path';

/** How much of the history one read may look at. Same numbers the dashboard shipped before the move. */
export const MAX_SCANNED_FILES = 50;
export const MAX_FILE_BYTES = 32 * 1024 * 1024;
export const MAX_EVENTS = 80;
export const MAX_SESSIONS = 12;

/**
 * The session files under `sessionsDir`, newest first, within the caps.
 *
 * @param {object} options - { sessionsDir, maxFiles?, maxBytes? }.
 * @returns {{ files: string[], scanned: number, skipped: number, truncated: boolean }} files to read, and whether
 *          anything was left out. `truncated` is computed here, not by a caller: a flag computed twice disagrees.
 */
export function scanSessionFiles(options = {}) {
  const dir = options.sessionsDir;
  const maxFiles = options.maxFiles ?? MAX_SCANNED_FILES;
  const maxBytes = options.maxBytes ?? MAX_FILE_BYTES;
  const found = [];
  const skippedFiles = [];

  if (!dir || !fs.existsSync(dir)) {
    return { files: [], scanned: 0, skipped: 0, skippedFiles: [], truncated: false };
  }

  /** Depth-first, and it does not follow a symlinked directory: `withFileTypes` reports a link as a link. */
  const walk = (current) => {
    if (found.length >= maxFiles) {
      return;
    }

    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (found.length >= maxFiles) {
        return;
      }

      const full = path.join(current, entry.name);

      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith('.jsonl')) {
        found.push(full);
      }
    }
  };

  walk(dir);

  const usable = [];
  let capped = false;

  for (const file of found) {
    const info = fs.statSync(file);

    if (info.size > maxBytes) {
      skippedFiles.push(file);
      continue;
    }

    usable.push({ file, mtime: info.mtimeMs });
  }

  if (found.length >= maxFiles) {
    capped = true;
  }

  usable.sort((left, right) => right.mtime - left.mtime);

  return {
    files: usable.map((entry) => entry.file),
    scanned: usable.length,
    skipped: skippedFiles.length,
    // The paths, not only the count: the caller logs, and a log that names no file sends the reader hunting.
    skippedFiles,
    truncated: capped || skippedFiles.length > 0,
  };
}
