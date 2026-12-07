# Coordination between the working session and the sidecar reviewer

Two live sessions act on one repository: the worker (this session) and the sidecar reviewer. Intercom
carries messages; it cannot stop a peer from acting. This file records the rules that do.

## The turn

`docs/sidecar/turn.json` is written by the sidecar's watcher and read here, read-only. It is derived
from activity, never claimed:

```json
{ "holder": "peer" | "sidecar" | "nobody", "since": ..., "reason": ..., "updatedAt": ..., "pid": ... }
```

- `holder=peer`: this session may work.
- `holder=sidecar`: this session is idle and the reviewer may verify, run a suite, or amend a plan.
- The reviewer sets the task with `/rule-next`, I execute it, report, and go quiet; the token moves to
  `sidecar` once I stop writing.

## The rules this session follows

1. No self-started work while `holder=sidecar`. The turn arrives with `/rule-next`, and the first
   record I write is what flips the token to `peer`.
2. Every suite, lint or app run goes through `node tools/busy.mjs run -- <command>`. A `busy` answer is
   final: I stop, say "waiting on your run", and do not retry.
3. Before a run I send one intercom line naming the intent and the expected duration:
   `intent: test, hold 4 min`. Declared, not detected: a run writes nothing, so activity cannot show it.
4. A number I report carries the holder I saw: "measured while holder=peer, sidecar quiet 100 s".
   It also carries the command and the fingerprint verdict from `tests/run.mjs`.
5. A lock older than 15 minutes, or whose pid is gone, is stale and can be taken. A lock that cannot
   be broken stops the project after one crash.

## Why a token alone is not enough

The token is derived from activity, so it flips on quiet, not on completion. A three-minute suite
writes nothing: 100 seconds in, the token says `sidecar` while the suite still runs, and the reviewer
may start its own. That is precisely the overlap this arrangement exists to prevent.

So the two mechanisms answer different questions and both are needed:

| question | answer |
| --- | --- |
| May I start work at all? | the turn token in `docs/sidecar/turn.json` |
| Is a run in progress right now? | `node tools/busy.mjs status`, and the lock `.busy.json` |

The token is the sidecar's, the lock is this session's, and each side respects both.

## The three layers

Each answers a different question. None replaces another.

| layer | question | who owns it | evidence |
| --- | --- | --- | --- |
| token | may I act at all? | sidecar, derived and lock-aware | `docs/sidecar/turn.json` |
| lock | is a run in progress right now? | this session, claimed | `.busy.json`, `node tools/busy.mjs status` |
| declaration | what am I about to do, and for how long? | whoever runs | the intercom line |

The token no longer flips on silence. The watcher reads `.busy.json`, and a held lock outranks the
derived state, so a silent run keeps its turn. Silence is not idleness.

## The rule that binds them

A run is legitimate only if it was declared **and** it holds the lock.

Either half alone leaves a hole. A declared run without the lock is invisible to both mechanisms,
because nothing derives a silent process. A locked run without a declaration leaves the other side
waiting on a turn it cannot explain.

The conjunction includes a one-off: `node --test tests/node/one-file.test.mjs` takes the lock too.

## Ticks live in the file

A tick in `docs/plans/*.md` is a markdown edit, and only the file counts. A `complete: true` call to
`rule_tool_next` reports a tick in its own cache and leaves the checkbox untouched. Measured on
WS9-T1: the tool said "Ticked WS9-T1, 0 after" while `grep -c "^- \[ \]"` still returned 1.

So a report says "ticked at `line` with this proof", never "the tool ticked it". The "next" answer has
the same caveat: the tool reads the file when it wants to and caches otherwise. The file decides, and
the tool is quoted with that caveat attached.

## The deadlock rule

Two correct mechanisms can still face each other, so the order is fixed:

1. Read `docs/sidecar/turn.json`. If it does not say `peer`, do not ask for the lock.
2. Holding the turn, ask for the lock. If it is `busy`, the other side is finishing a run inside its
   own turn: wait, and do not retry in a loop.
3. A `busy` answer is never a reason to take the turn back. It is a reason to wait for a message.

## Owner words

The lock prints one of two fixed words, so `node tools/busy.mjs status` reads the same months from
now. Those words are `worker` for this session and `sidecar` for the reviewer. `BUSY_OWNER` overrides the word, and that
variable is the only place a third worker would need a change. A session id is never written into the
lock: a uuid tells a reader nothing about who is running what.

## Questions answered

- Reading `docs/sidecar/turn.json` is allowed and expected: that directory is read-only for this
  session, which is what makes the reviewer's evidence independent.
- "No self-started work while holder=sidecar" is the same rule as the handshake's "wait for
  `/rule-next`", stated once instead of twice.
- `intent` is declared over intercom before the run, never inferred from a process list. A
  declaration survives in the message log; a process list does not.
