// SPDX-License-Identifier: MIT
/**
 * Mask the three shapes ADR 016 names, and nothing else.
 *
 * `redact(text)` is a pure function so the monitor, the export and the tests all run the same rules. The shapes are
 * detected by pattern rather than by `os.homedir()`, because a session line can come from another machine and a
 * mask that only knows this laptop's home would leak the name it was supposed to hide.
 *
 * Out of scope on purpose: names, postal addresses and anything that needs judgement. A mask that misses a name is
 * a limitation; a mask that rewrites a sentence is damage.
 */

/** The masks. Fixed strings, no partial preservation: `~/…` tells an attacker where to look. */
export const MASKS = { path: '<path>', email: '<email>', remote: '<remote>' };

/**
 * Home directories, both separators, either drive case: a Windows path may arrive as `C:\Users\x` or `C:/Users/x`,
 * and a mask that only knows one of the two is a mask that leaks the name it was asked to hide.
 */
const HOME = /(?:\/Users\/|\/home\/|[A-Za-z]:[\\/]+[Uu]sers[\\/]+)[^\s"'`<>:;,)]+/g;

/** An email-like token. Deliberately narrow: a token with no dot after the at-sign is not matched. */
const EMAIL = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g;

/** A remote that carries a user name: `git@host:owner/repo` and `https://user@host/repo`. */
const REMOTE = /\b(?:[a-z][a-z0-9+.-]*:\/\/[^\s/@"']+@[\w.-]+(?::\d+)?\/[^\s"'`]+|[\w.-]+@[\w.-]+:[^\s"'`]+\/[^\s"'`]+)/g;

/** Apply the three masks once, in an order that keeps a remote from being eaten by the email rule. */
export function redact(text) {
  return String(text ?? '')
    .replaceAll(REMOTE, MASKS.remote)
    .replaceAll(EMAIL, MASKS.email)
    .replaceAll(HOME, MASKS.path);
}

/** How many masks a string would receive, for a status line or a test that wants a count. */
export function redactionCount(text) {
  const value = String(text ?? '');

  return [REMOTE, EMAIL, HOME].reduce((total, pattern) => total + (value.match(pattern) ?? []).length, 0);
}
