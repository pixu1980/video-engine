# 016: Redact at display time, and never rewrite stored evidence

- **Date**: 2026-12-07
- **Status**: accepted
- **Tags**: privacy, evidence, monitor
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

The monitor republishes Claude Code session text, and a session line can carry a home path, an email address, or a
name. Privacy item F7 asks for a redaction mode. The obvious implementation, rewriting files on disk, is wrong for a
reason that has nothing to do with difficulty: **a rewrite changes evidence**. `words.json` is bound to
`voice.mp3` by its timings, `transcript.txt` is what the voice was synthesized from, and a stored record that no
longer matches the audio it came from is a file that lies about its own provenance.

So the question "what happens to text already stored" has two defensible answers and one wrong one. Silently
rewriting is the wrong one, and silence is the other wrong one.

## Decision

**1. What counts as personal.** Three shapes, chosen because each is detectable without guessing at semantics:

- an absolute path under a home directory (`/Users/<name>`, `/home/<name>`, `C:\Users\<name>`);
- an email-like token (`local@domain.tld`);
- a remote that carries a user name, in **both** forms: the scp form `git@host:owner/repo` and the URL form
  `https://user@host/repo`, with or without a password in it.

Names, addresses in prose and anything requiring judgement are out of scope, and the ADR says so rather than
pretending a regex can do it. A mask that misses a name is a limitation; a mask that silently rewrites a sentence is
damage.

**1a. How a home is detected.** By **pattern**, not by `os.homedir()`. A session line can come from another machine,
and a mask that only knows this laptop's home would leak exactly the name it was asked to hide. The pattern is
`/Users/<name>`, `/home/<name>`, and `[A-Za-z]:[\\/]Users[\\/]<name>` — the Windows spellings matter because a path
arrives as `C:\Users\x`, as `C:/Users/x`, and with a lower-case drive and lower-case `users`, and a fixture for each
is cheaper than the bug report.

**2. What the mask is.** `<path>`, `<email>`, `<remote>`. Fixed strings, no partial preservation: half a path is
still a disclosure, and `~/…` tells an attacker where to look.

**3. When it applies.** At **display time**, in the monitor, driven by the existing `sessionText` key: `counts`
already drops the words, and a new `redacted` value shows the text with the three shapes masked. The stored file is
never touched.

**4. What happens to text already stored.** Nothing is rewritten in place, and that is a principle rather than a
limitation. What exists instead is an explicit **export**: a command that writes a *new* file with the mask applied,
leaves the original untouched, and states in its header which file it came from and what was masked. A copy that
says where it came from is evidence; a rewritten original is not.

## Consequences

- The monitor's redaction is a view, so turning it on or off never destroys anything.
- An export produces a shareable artifact and leaves the record that a render depends on exactly as it was.
- The three shapes are tested against fixtures, and a fourth shape is a change to this ADR rather than a patch to a
  regex.
- Anything the three shapes do not catch stays visible, and the ADR says so: the mode reduces exposure, it does not
  promise anonymity.
