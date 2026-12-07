# 002: Keep Python stages as CLIs behind a job runner

- **Date**: 2026-12-05
- **Status**: accepted
- **Tags**: architecture, pipeline, electron
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

TTS, transcription, render and mux exist as 11 CLI entry points with 76 flags. Porting them to Node would drop edge-tts and faster-whisper, which have no mature Node equivalents.

## Decision

Leave the stages in Python and add scripts/jobrun.mjs as a job runner. The app spawns jobs through it and reads JSONL events plus out/job.json.

## Consequences

Gains: the working pipeline is untouched and the app gets a stable contract. Costs: Python and Node runtimes ship together, and each stage keeps its flags until wrapped.

## What would end this

A stage gains a maintained Node implementation, or the job protocol cannot express a needed capability.

## Alternatives Considered

1. Port every stage to Node libraries
1. Let Electron spawn stage commands directly
1. Run the pipeline as a local HTTP service
