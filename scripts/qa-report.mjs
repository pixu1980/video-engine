#!/usr/bin/env node
/**
 * Checklist as data (plan step WS8-T3).
 *
 * references/qa-checklist.md is a list a human walks through by looking at frames. Three of its
 * items can be checked without eyes, because they are facts about files:
 *
 *   1. a frame exists for every scene start (the stills a render wrote);
 *   2. every start cue resolves in words.json and lands inside its scene, in ascending order;
 *   3. every caption line respects the wrap width the TTS pipeline uses.
 *
 * Everything else on that checklist needs a person. This tool reports what a person then reads, and
 * it never says "passed" for a check it did not run: no stills means `skip`, not `pass`.
 *
 * Usage:
 *   node scripts/qa-report.mjs videos/<slug> [--max-chars 42]
 *
 * Writes `<project>/out/qa.json`. Exit 0 when nothing failed, 1 when at least one check failed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_CHARS = 42;

/** Same normalization as runtime.js and scripts/jsv_common.py, so a cue matches the transcript. */
const norm = (s) => String(s).toLowerCase().normalize('NFD').replaceAll(/[\u0300-\u036f]/g, '').replaceAll(/[^a-z0-9]+/g, '');

/** Read a JSON file, or null when it is absent. */
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    return null;
  }
}

/** Scene ids with their start cue and their inner cues, read from the scenes.js text.
 *  The file is data by contract (ADR 007), so a regex read is enough and no browser is needed. */
export function readScenes(source) {
  const body = source.slice(source.indexOf('scenes:') + 6);
  const parts = [...body.matchAll(/\{\s*id:\s*'([^']+)',\s*start:\s*(?:'@([^']*)'|([\d.]+))/g)];
  const scenes = parts.map((match) => ({
    id: match[1],
    start: match[3] ? { seconds: Number(match[3]) } : { cue: match[2] },
  }));

  for (const [index, scene] of scenes.entries()) {
    const from = parts[index].index;
    const to = index + 1 < parts.length ? parts[index + 1].index : body.length;
    scene.inner = [...body.slice(from, to).matchAll(/@([^'"\\]+)/g)].map((match) => match[1].trim()).filter((cue) => cue !== scene.start.cue);
  }

  return scenes;
}

/** Resolve a cue phrase to seconds in the transcript, or null when the words are not there. */
export function resolveCue(words, phrase, occurrence = 1) {
  const target = String(phrase).split(/\s+/).map(norm).filter(Boolean);
  const haystack = words.map((entry) => norm(entry.w));
  let found = 0;

  for (let i = 0; i + target.length <= haystack.length; i++) {
    if (target.every((token, j) => haystack[i + j] === token) && ++found === occurrence) {
      return words[i].s;
    }
  }

  return null;
}

/** Captions as ordered blocks: index, start, end and the text lines. */
export function readCaptions(text) {
  return text
    .split(/\r?\n\r?\n/)
    .map((block) => block.trim().split(/\r?\n/))
    .filter((lines) => lines.length >= 2)
    .map((lines, order) => ({
      index: order + 1,
      from: lines[0].includes('-->') ? '' : lines[0],
      time: lines[0].includes('-->') ? lines[0] : lines[1],
      text: lines.slice(lines[0].includes('-->') ? 1 : 2),
    }));
}

/** Every check, as data. A check carries its own evidence, so a reader can audit the reader. */
export function buildReport(project, options = {}) {
  const maxChars = options.maxChars || MAX_CHARS;
  const dir = path.resolve(project);
  const slug = path.basename(dir);
  const scenesSource = fs.existsSync(path.join(dir, 'scenes.js')) ? fs.readFileSync(path.join(dir, 'scenes.js'), 'utf8') : '';
  const wordsFile = readJson(path.join(dir, 'words.json'));
  const captionsFile = path.join(dir, 'captions.srt');
  const index = readJson(path.join(dir, 'out', 'stills', '_index.json'));
  const scenes = readScenes(scenesSource);
  const checks = [];

  checks.push(scenes.length
    ? { id: 'scenes-present', status: 'pass', detail: scenes.length + ' scenes read from scenes.js' }
    : { id: 'scenes-present', status: 'fail', detail: 'no scene matched { id, start } in scenes.js' });

  if (!index || !Array.isArray(index.frames) || !index.frames.length) {
    checks.push({ id: 'frame-exists', status: 'skip', detail: 'no out/stills/_index.json: run a --still render first' });
  } else {
    const covered = new Set(index.frames.map((frame) => frame.scene));

    for (const scene of scenes) {
      checks.push(covered.has(scene.id)
        ? { id: 'frame-exists', scene: scene.id, status: 'pass', detail: 'a still exists for this scene' }
        : { id: 'frame-exists', scene: scene.id, status: 'fail', detail: 'no still for this scene: run --still at its start' });
    }
  }

  if (!wordsFile || !Array.isArray(wordsFile.words)) {
    checks.push({ id: 'cue-in-scene', status: 'skip', detail: 'no words.json: cues cannot be resolved' });
  } else {
    const starts = scenes.map((scene) => {
      const seconds = scene.start.cue ? resolveCue(wordsFile.words, scene.start.cue) : scene.start.seconds;

      return { id: scene.id, seconds };
    });

    for (const [index2, entry] of starts.entries()) {
      if (entry.seconds == null) {
        checks.push({ id: 'cue-in-scene', scene: entry.id, status: 'fail', detail: 'start cue not found in words.json' });

        continue;
      }

      const next = starts[index2 + 1];
      const ordered = !next || next.seconds == null || next.seconds > entry.seconds;

      checks.push(ordered
        ? { id: 'cue-in-scene', scene: entry.id, status: 'pass', detail: 'start at ' + entry.seconds.toFixed(2) + 's, in order' }
        : { id: 'cue-in-scene', scene: entry.id, status: 'fail', detail: 'starts at or after the next scene' });
    }

    for (const scene of scenes) {
      for (const cue of scene.inner) {
        const seconds = resolveCue(wordsFile.words, cue);

        checks.push(seconds == null
          ? { id: 'cue-in-scene', scene: scene.id, status: 'fail', detail: 'inner cue not found: ' + cue.slice(0, 60) }
          : { id: 'cue-in-scene', scene: scene.id, status: 'pass', detail: 'inner cue at ' + seconds.toFixed(2) + 's: ' + cue.slice(0, 60) });
      }
    }
  }

  if (!fs.existsSync(captionsFile)) {
    checks.push({ id: 'caption-length', status: 'skip', detail: 'no captions.srt' });
  } else {
    const captions = readCaptions(fs.readFileSync(captionsFile, 'utf8'));

    for (const caption of captions) {
      for (const line of caption.text) {
        checks.push(line.length <= maxChars
          ? { id: 'caption-length', caption: caption.index, status: 'pass', detail: line.length + '/' + maxChars + ' chars' }
          : { id: 'caption-length', caption: caption.index, status: 'fail', detail: line.length + '/' + maxChars + ' chars: ' + line.slice(0, 60) });
      }
    }
  }

  const count = (status) => checks.filter((check) => check.status === status).length;
  const report = {
    project: slug,
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    maxChars,
    summary: { total: checks.length, pass: count('pass'), fail: count('fail'), skip: count('skip') },
    checks,
  };

  return report;
}

/** Write the report into the project and return its path. */
export function writeReport(project, report) {
  const dir = path.join(path.resolve(project), 'out');

  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'qa.json');

  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');

  return file;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [project, ...rest] = process.argv.slice(2);

  if (!project) {
    console.error('usage: node scripts/qa-report.mjs videos/<slug> [--max-chars 42]');
    process.exit(2);
  }

  const flag = rest.indexOf('--max-chars');
  const report = buildReport(project, { maxChars: flag >= 0 ? Number(rest[flag + 1]) : MAX_CHARS });
  const file = writeReport(project, report);

  console.log(path.relative(ROOT, file));
  console.log('pass ' + report.summary.pass + ' · fail ' + report.summary.fail + ' · skip ' + report.summary.skip);
  process.exit(report.summary.fail ? 1 : 0);
}
