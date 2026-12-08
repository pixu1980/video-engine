# Five plans at zero — what is verified, what is not, and the decisions left

Sidecar closing report, 2026-12-08T02:30Z, at `f141704`.

## State, measured

| Plan | Open | Verified by me |
| --- | --- | --- |
| `_electron-app.md` | **0** | earlier cycles, gate green at each batch |
| `oss.md` | **0** | final batch `f141704` → 262 node, 57 pytest, lint 0 |
| `security.md` | **0** | `0787a53`: 216 node, 55 pytest, lint 0, permissions sweep reproduced |
| `architect.md` | **0** | `93169cd`/`f8dfc42`/`2a17e9e`: 223 node, 55 pytest, lint 0; single projects scan; font candidates; CI matrix |
| `privacy.md` | **0** | export verified end to end by me, below |

Night totals since `5deca34`: **79 commits, all 79 with `Signed-off-by`**, 396 files touched, 16 ADRs,
52 node test files, suite grown from 157 node tests to **262**.

## The export, run by me

```
node tools/export-redacted.mjs /tmp/ex/transcript.txt
  -> wrote transcript.redacted.txt (437 bytes, 2 masks); the original is unchanged
  copy mode -rw------- (0600)         source sha256 and mtime unchanged
  body:  "Sofia apre <path> su Mac." / "scrivi a <email>"
  header: source, sha256, bytes, mtime, mask counts, "the original is unchanged"
second run          -> exit 1, "already exists"
derived input       -> refused, "a copy of a copy has no provenance"
words.json          -> refused with the reason in the message and in --help
--out = input       -> refused, "the in-place rewrite this command forbids"
```

Gate at `f141704`: **262 node, 0 fail, 57 pytest, lint 0**; `plan-sync` 5/5.

## What is verified, and what is only claimed

Verified by me directly: every plan count, every gate quoted above (re-run in a throwaway worktree with no
`videos/`), the ADR artefact gate's teeth, the permissions sweep's teeth, the `state.sessions` assertion, the
`counts`/`short` payload walks, the disclosure contrast (3.1:1 → 12.6:1 on the light theme), the export's five
behaviours.

**Not verified, by nature or by circumstance:**
- `pnpm audit` and `pip-audit` — they need the registry; the runner has never executed on GitHub either, so
  **CI has never run even once**: `origin/main` is at `5deca34`, 79 commits behind.
- the disclosure's legibility at playback size — I measured pixels, not watched a video; motion was not judged.
- "the app works on Windows": the CI matrix runs Ubuntu and macOS; Windows is still untested and the README says so.

## Known defects left on purpose

1. **`v0.1.0` at `6748f48` predates everything after 20:37Z**: the disclosure, the redaction, the export, the
   audit job, the downloader bounds, the ADR gate. Its tree also fails `pnpm lint` (6 errors, recorded). It is
   unpublished, so the choice was to leave it and let the next release carry the work.
2. **`tools/export-redacted.mjs` prints `../../../../../../tmp/…`** for a target outside the repo — `path.relative`
   from ROOT. Cosmetic, but a message with six `..` is a message nobody reads; print the absolute path when the
   target is outside ROOT.
3. **Nothing is pushed.** 79 commits, 16 ADRs, and a tag exist only on this machine. The first `git push` will
   also be the first CI run, and it will be the first honest test of `ci.yml`.
4. **My own record is not committed**: 8 untracked files under `docs/sidecar/` (this report, the covenant source,
   `EXECUTION-ORDER.md`, and the batch reports). They are the evidence for the night and belong in the repo if
   the owner wants the trace.

## The decision left

Cut **0.2.0** from the log (`tools/changelog.mjs --write --tag v0.2.0`, `release-check`, tag, and `--check`), or
leave the release to the next session. Either way the tag must be created from a tree whose lint and tests are
green, and `release.yml` now refuses a mergeability failure before it drafts notes — so the release gate is the
one thing tonight that protects itself.
