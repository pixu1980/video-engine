#!/usr/bin/env node
/**
 * Compile a script spec into script.txt for scripts/tts_edge.py (plan step WS4-T2).
 *
 *   import { compileScript } from './tools/script-compile.mjs';
 *   const { text, warnings } = compileScript(spec);
 *
 * CLI:
 *   node tools/script-compile.mjs script.json            # prints script.txt
 *   node tools/script-compile.mjs script.json out.txt    # writes the file
 *
 * Markup this emits, and only this: `[pause N]`, `[en]...[/en]`, `[es]...[/es]`,
 * `[voice:it-IT-DiegoNeural]...[/voice]`. Rate and pitch are global in tts_edge.py, so a per-block
 * value raises a warning instead of silently changing the whole file.
 *
 * Validation is explicit and small: block kind, required fields, types and the regexes of
 * schemas/script.schema.json. A full JSON Schema engine is not used here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NESTED_LANGUAGES = new Set(['en', 'es']);
const VOICE = /^[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural$/;
const RATE = /^[+-][0-9]{1,3}%$/;
const PITCH = /^[+-][0-9]{1,4}Hz$/;
const LANG = /^[a-z]{2}(-[A-Za-z0-9]{2,8})?$/;
const CUE_ID = /^[a-z][a-z0-9-]*$/;

const locale = (language) => (language || '').slice(0, 2).toLowerCase();

/** Validate a script spec. Returns a list of `path: message`, empty when the spec is valid.
 *  @param {object} spec parsed script spec
 *  @returns {string[]}
 */
export function validateScript(spec) {
  const errors = [];
  const where = 'script';

  if (!spec || typeof spec !== 'object') {
    return [`${where}: expected an object`];
  }

  if (!Array.isArray(spec.blocks) || !spec.blocks.length) {
    errors.push(`${where}.blocks: at least one block is required`);
  }

  if (spec.language && !LANG.test(spec.language)) {
    errors.push(`${where}.language: invalid tag ${JSON.stringify(spec.language)}`);
  }

  if (spec.voice && !VOICE.test(spec.voice)) {
    errors.push(`${where}.voice: invalid voice name ${JSON.stringify(spec.voice)}`);
  }

  if (spec.rate && !RATE.test(spec.rate)) {
    errors.push(`${where}.rate: invalid rate ${JSON.stringify(spec.rate)}`);
  }

  if (spec.pitch && !PITCH.test(spec.pitch)) {
    errors.push(`${where}.pitch: invalid pitch ${JSON.stringify(spec.pitch)}`);
  }

  const allowed = new Set(['kind', 'text', 'voice', 'rate', 'pitch', 'language', 'cues', 'seconds', 'note']);
  (spec.blocks || []).forEach((block, index) => {
    const at = `blocks[${index}]`;

    if (!block || typeof block !== 'object') {
      errors.push(`${at}: expected an object`);

      return;
    }

    for (const key of Object.keys(block)) {
      if (!allowed.has(key)) {
        errors.push(`${at}: unknown key ${key}`);
      }
    }

    if (block.kind === 'speech') {
      if (typeof block.text !== 'string' || !block.text.trim()) {
        errors.push(`${at}.text: required`);
      }

      if (block.voice && !VOICE.test(block.voice)) {
        errors.push(`${at}.voice: invalid voice name`);
      }

      if (block.rate && !RATE.test(block.rate)) {
        errors.push(`${at}.rate: invalid rate`);
      }

      if (block.pitch && !PITCH.test(block.pitch)) {
        errors.push(`${at}.pitch: invalid pitch`);
      }

      if (block.language && !LANG.test(block.language)) {
        errors.push(`${at}.language: invalid tag`);
      }

      const ids = new Set();
      (block.cues || []).forEach((cue, cueIndex) => {
        const cueAt = `${at}.cues[${cueIndex}]`;

        if (!cue || typeof cue !== 'object') {
          errors.push(`${cueAt}: expected an object`);

          return;
        }

        if (typeof cue.id !== 'string' || !CUE_ID.test(cue.id)) {
          errors.push(`${cueAt}.id: required, lowercase with dashes`);
        }
        else if (ids.has(cue.id)) {
          errors.push(`${cueAt}.id: duplicate ${cue.id}`);
        }
        else ids.add(cue.id);

        if (typeof cue.phrase !== 'string' || !cue.phrase.trim()) {
          errors.push(`${cueAt}.phrase: required`);
        }

        if (cue.end !== undefined && typeof cue.end !== 'boolean') {
          errors.push(`${cueAt}.end: expected a boolean`);
        }

        if (cue.offset !== undefined && (typeof cue.offset !== 'number' || Math.abs(cue.offset) > 10)) {
          errors.push(`${cueAt}.offset: number within -10 and 10`);
        }
      });
    } else if (block.kind === 'pause') {
      if (typeof block.seconds !== 'number' || block.seconds < 0.1 || block.seconds > 120) {
        errors.push(`${at}.seconds: number between 0.1 and 120`);
      }
    } else {
      errors.push(`${at}.kind: must be speech or pause`);
    }
  });

  return errors;
}

function wrap(block, spec, warnings, index) {
  const text = block.text.trim();
  const mainVoice = spec.voice;
  const mainLanguage = locale(spec.language);

  if (block.language && locale(block.language) !== mainLanguage) {
    const short = locale(block.language);

    if (NESTED_LANGUAGES.has(short)) {
      return `[${short}]${text}[/${short}]`;
    }

    if (!block.voice) {
      warnings.push(`blocks[${index}]: language ${block.language} is not en or es and has no voice, read with the main voice`);

      return text;
    }

    return `[voice:${block.voice}]${text}[/voice]`;
  }

  if (block.voice && block.voice !== mainVoice) {
    return `[voice:${block.voice}]${text}[/voice]`;
  }

  if (block.rate && block.rate !== spec.rate) {
    warnings.push(`blocks[${index}]: rate ${block.rate} ignored, tts_edge.py applies one rate to the whole file`);
  }

  if (block.pitch && block.pitch !== spec.pitch) {
    warnings.push(`blocks[${index}]: pitch ${block.pitch} ignored, tts_edge.py applies one pitch to the whole file`);
  }

  return text;
}

/** Compile a script spec into the markup scripts/tts_edge.py reads.
 *  @param {object} spec parsed script spec
 *  @returns {{ text: string, warnings: string[] }}
 */
export function compileScript(spec) {
  const errors = validateScript(spec);

  if (errors.length) {
    const error = new Error('script spec is not valid:\n  ' + errors.join('\n  '));
    error.errors = errors;
    throw error;
  }

  const warnings = [];
  const parts = spec.blocks.map((block, index) =>
    block.kind === 'pause' ? `[pause ${block.seconds}]` : wrap(block, spec, warnings, index),
  );
  // tts_edge.py reads a blank line as extra silence, so blocks are joined with one newline.
  return { text: parts.join('\n') + '\n', warnings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , specPath, outPath] = process.argv;

  if (!specPath) {
    console.error('usage: node tools/script-compile.mjs <script.json> [script.txt]');
    process.exit(2);
  }

  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const { text, warnings } = compileScript(spec);

  for (const warning of [...new Set(warnings)]) console.error('warning: ' + warning);

  if (outPath) {
    fs.writeFileSync(outPath, text);
  }
  else process.stdout.write(text);
}
