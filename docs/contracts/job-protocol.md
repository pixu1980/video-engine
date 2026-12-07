# Job protocol

Contract between the app and the pipeline stages (plan step WS5-T1, finding F3).

The pipeline is 11 CLI entry points with 76 flags and no orchestration API. This document fixes the
contract a runner and a UI share. It changes no stage behavior: a stage keeps its flags and still
writes what it writes today.

Status: draft, version 1. Owner: WS5.

## Terms

- **stage**: one pipeline step. The four wrapped first are `tts`, `transcribe`, `render`, `mux`.
- **job**: one execution of one stage on one project.
- **runner**: the process that spawns a stage and speaks this protocol. Candidate: `scripts/jobrun.mjs`.
- **consumer**: anything that reads the job. Candidate: the Electron UI, the dashboard.

## Files a job writes

All paths are relative to the project folder.

| Path | Written by | Content |
| --- | --- | --- |
| `out/job.json` | runner | the job object, rewritten on every state change |
| `out/artifacts.json` | runner | the artifact list, appended per stage |
| `out/progress.json` | render.mjs today | keeps working until the UI moves to job.json |

A runner overwrites both files on start. One project has one active job at a time; a second start is
rejected with `busy`.

## Job object

`out/job.json`, JSON, schema version 1.

```json
{
  "schemaVersion": 1,
  "id": "render-20261206T144500Z",
  "stage": "render",
  "project": "/abs/path/to/project",
  "command": ["node", "scripts/render.mjs", "videos/x", "--workers", "4"],
  "pid": 4242,
  "runnerPid": 4200,
  "state": "running",
  "startedAt": "2026-12-06T14:45:00.120Z",
  "endedAt": null,
  "elapsed": 12.4,
  "exitCode": null,
  "progress": { "done": 1200, "total": 3831, "unit": "frames", "rate": 96.8, "eta": 27.2 },
  "artifacts": [],
  "error": null
}
```

Field rules:

- `id`: unique per run. Built from stage and start time.
- `stage`: one of `tts`, `transcribe`, `render`, `mux`.
- `command`: the argv actually executed, without secrets.
- `pid`: the stage process, written when the stage starts.
- `runnerPid`: the runner that owns the job. This is the liveness key: when it is gone, the job is
  abandoned, even if the stage child outlived it.
- `state`: see the state machine below.
- `elapsed`: seconds since `startedAt`, rounded to 0.1.
- `progress`: `unit` is `frames`, `words`, `bytes` or `none`. `rate` and `eta` are null when unknown.
- `artifacts`: paths of the files the job produced, relative to the project.
- `error`: `{ "message": string, "exitCode": number }` when the state is `error`, else null.

Consumers ignore unknown fields. Producers add fields only with a version bump.

## States

```text
queued --start--> running --ok------> done
                     |  \--signal---> canceled
                     \--failure-----> error
```

| State | Meaning | Terminal |
| --- | --- | --- |
| `queued` | accepted, no process yet | no |
| `running` | process alive | no |
| `done` | exit code 0 | yes |
| `error` | non-zero exit code, or the runner could not start the stage | yes |
| `canceled` | stop requested. `exitCode` is the observed one: 143 after SIGTERM, 137 after SIGKILL | yes |

Rules:

1. A terminal state never changes.
2. Cancel sends SIGTERM, waits 5 s, then SIGKILL.
   `canceled` follows the runner's intent, not the number: 143 and 137 both map to `canceled`.
   Once a cancel was requested, `error` never wins.
3. A job with no progress file and no event for 30 s is shown as `stalled` by the UI. `stalled` is a
   view, not a state: it does not appear in `job.json`.
4. Exit code 0 with a missing artifact is `error`, because the stage promised a file.
   The promise follows the arguments: a `render` run with `--still` promises `out/stills`, because a
   still run produces frames and no video. Every other render run promises `out/video.mp4`.
5. A runner can die without cleaning up: `kill -9`, an OOM kill, a force-quit of the app. The record
   stays `running` and would lock the project forever.
   The next start probes `runnerPid`: alive means busy, gone means the job is abandoned.
   An abandoned job is concluded in place as `error` with
   `{"message": "runner died while the job was running"}`, and the new start is accepted.
6. A killed runner leaves its stage child running. The recovery kills that orphan with SIGKILL before
   the new job starts, because a stage that cannot report may still write into `out/`.
7. Both facts appear as `job.log` lines level `warn` in the new job's event stream, with the abandoned
   id and the killed pid.
8. Pid reuse is a known residual risk: a recycled `runnerPid` reads as alive, and the project reports
   `busy` until that pid exits. The probe cannot prove identity without a per-platform inspection.

## Events

One JSON object per line on **stdout**. Human text goes to stderr. A line that is not JSON is a
protocol violation, and the consumer records it as `job.log` level `warn`.

| Event | Fields | When |
| --- | --- | --- |
| `job.started` | `id`, `stage`, `pid`, `at` | process spawned |
| `job.progress` | `done`, `total`, `unit`, `at` | at most 4 per second |
| `job.log` | `level`, `message`, `at` | stage output worth showing |
| `job.artifact` | `path`, `bytes`, `at` | a file the job produced is complete |
| `job.finished` | `state`, `exitCode`, `elapsed`, `at` | terminal state reached |

Example session, render stage:

```text
{"event":"job.started","id":"render-20261206T144500Z","stage":"render","pid":4242,"at":"2026-12-06T14:45:00.120Z"}
{"event":"job.log","level":"info","message":"Render 3831 frames @30fps, 4 workers","at":"2026-12-06T14:45:00.400Z"}
{"event":"job.progress","done":600,"total":3831,"unit":"frames","at":"2026-12-06T14:45:06.000Z"}
{"event":"job.artifact","path":"out/video.mp4","bytes":11829344,"at":"2026-12-06T14:45:33.000Z"}
{"event":"job.finished","state":"done","exitCode":0,"elapsed":32.9,"at":"2026-12-06T14:45:33.020Z"}
```

## Artifact list

`out/artifacts.json`, one entry per file, appended by the runner. The UI reads it to show what a job
produced without scanning the folder.

```json
{
  "job": "render-20261206T144500Z",
  "artifacts": [
    { "path": "out/video.mp4", "stage": "render", "bytes": 11829344, "at": "2026-12-06T14:45:33.000Z" }
  ]
}
```

Rules:

1. `path` is relative to the project and contains no `..`.
2. `bytes` is the size at write time. `sha256` is optional and, when present, hex lowercase.
3. An artifact appears once. A second write to the same path replaces the entry.

## Adapters for today's stages

| Stage | Today | Adapter |
| --- | --- | --- |
| `render` | writes `out/progress.json`, prints a `%` line every 5 points | read progress.json once per second, emit `job.progress` |
| `tts` | prints `OK: …` at the end | emit `job.started`, then one `job.log`, then `job.artifact` for `audio/voice.mp3` |
| `transcribe` | prints one line per segment | `job.log` per line, `job.progress` per segment |
| `mux` | prints `OK: …` | same shape as `tts` |

An adapter never edits its stage. It parses stdout and the files the stage already writes.
Today's stages print human text on stdout, so the adapter prefixes their stdout.
Prefixing keeps the protocol honest: a bare human line would fire the non-JSON warning on every run.

## Compatibility with what exists

1. `scripts/render.mjs:236` writes progress.json; the object fields sit at `:238-240`.
   The protocol carries the subset the UI reads: `status`, `done`, `total`, `rate`, `eta`.
   The file also holds `fps`, `workers`, `width`, `height`, `startedAt` and `updatedAt`, which a
   consumer may read but the protocol does not require.
   `jobrun.mjs` maps `running` to `running`, `concat` to `running` with `unit: "frames"`, `done` to
   `done`, `error` to `error`.
2. The dashboard reads progress.json today (`dashboard/server.mjs:44`). It keeps doing so until the
   UI reads job.json, which is a later step.
3. No stage gains a flag. Flags pass through unchanged.

## Open points

1. Concurrency: one job per project. A queue is out of scope for version 1.
2. `sha256` of artifacts: useful for the analysis screen, costs a second read. Not required in v1.
3. Cancellation of a render already in the concat phase: the runner cannot interrupt ffmpeg's concat
   today. Recorded as a known gap.
