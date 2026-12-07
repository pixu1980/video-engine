# Cycle 32 — `Object has been destroyed`: the crash the owner saw, and the flaky suite

- **Reported by the owner**: an Uncaught Exception from the Electron main process,
  `TypeError: Object has been destroyed at ChildProcess.<anonymous> (app/main.mjs:295:18)`
- **Reproduced by reading the code**: yes, and it explains two other symptoms at once
- **Verdict**: **FAIL — blocking**: every `event.sender.send` in the job path is unguarded

## The crash

`app/main.mjs:295`:

```js
child.on('close', (code) => {
  running.delete(slug);
  event.sender.send('shell:job-event', { slug, event: { event: 'job.exit', exitCode: code } });
});
```

`event.sender` is the `WebContents` that started the job. When the window is destroyed before the child
exits — window closed, app quitting, the self check closing its window after the gate — that object is
gone and `send` throws `TypeError: Object has been destroyed`. In the main process that is an uncaught
exception: Electron prints the trace the owner pasted and the app dies with a non-zero exit.

`grep -n "event.sender.send" app/main.mjs` → **four** calls, at `:276`, `:284`, `:290`, `:295`.
`grep -c isDestroyed app/main.mjs` → **0**. Three of the four are bare; the one at `:276` sits inside
`try { … } catch { /* a malformed line from the runner is ignored */ }`, which swallows the destroyed-window
error too — it works by accident and hides real parse failures at the same time.

Fix:

1. One guarded send per job, used by all four sites:
   `const send = (payload) => { if (!event.sender.isDestroyed()) event.sender.send('shell:job-event', payload); }`
   and keep a `try/catch` around it for the race between the check and the send.
2. Narrow the `:276` catch to `JSON.parse` only, so a bad line and a dead window stop being the same event.
3. `app.on('before-quit', () => { for (const child of running.values()) child.kill('SIGTERM'); })`, so a job
   does not outlive the UI. Today only `window-all-closed` exists (`:726`) and it does not touch children.

## Why the suite is flaky, and it is not the same bug

Four consecutive runs on this tree, `portal` unchanged in between:

| Run | Result | Failing test |
| --- | --- | --- |
| 1 | 112/112 | — |
| 2 | 111/112 | `the app opens on macOS, loads a project and runs a --still job` |
| 3 | 110/112 | the same gate test |
| 4 | 111/112 | `a brief saves into a project that does not exist yet` |

The gate failure payload shows the cause:

```
"slug":"gate-probe", "events":[… "job.finished"], "artifacts":[],
"log":["[render] Error in scenes.js:","[render] Error: cannot load scenes.js?v=ynxk6f29zla"],
"project":{"script":true,"scenes":false}, "probeHidden":true
```

`scenes.js` was **gone while the job was running**. `app/main.mjs:103` `sweepStaleProbes(keep)` runs at app
start and removes every `videos/*-probe` except the one it was handed. The gate test creates `gate-probe`,
launches the app, and the app's own sweep deletes the fixture the test is about to render — the test then
measures a 404 and calls it an app failure.

The fourth-run failure (`a brief saves…`) exits non-zero with only the expected hostile-call noise in
stderr, which is the signature of the `Object has been destroyed` crash above: the test's window closes
while the child is still emitting.

So two independent defects wear one costume:

- **crash**: sends to a destroyed `WebContents` (owner-visible, blocking);
- **flaky gate**: the app-level probe sweep races the tests that own probes. The suite already has the right
  place for that sweep — `tests/node/_probes.mjs` runs before the suite — and the app-level copy is the one
  that races. Either drop it, or keep it and pass the keep-slug through the environment
  (`JSV_KEEP_PROBE=gate-probe`) so the app cannot delete the fixture it is about to use.

## What this says about the green numbers

"88 node + 30 python, 0 fail" was true of the run that measured it. Four runs of the same tree gave
112, 111, 110, 111 passes. A suite that is green 1 time in 4 is a suite whose green means nothing — and the
number of tests moved from 88 to 112 while the claim stayed at 88, which is the same snapshot problem one
level down.
