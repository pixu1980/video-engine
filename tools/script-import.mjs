#!/usr/bin/env node
/**
 * Best-effort import of script.txt back into a script spec (plan step WS4-T2).
 *
 *   import { importScript } from './tools/script-import.mjs';
 *   const { spec, warnings } = importScript(text);
 *
 * CLI:
 *   node tools/script-import.mjs script.txt             # prints the JSON spec
 *   node tools/script-import.mjs script.txt script.json # writes the file
 *
 * Limits, stated on purpose:
 * - `[en]` and `[es]` become a block `language`; the voice is left to the tool default.
 * - `[voice:x]` becomes a block `voice`.
 * - Cues are not recovered: script.txt has no cue markers, so the spec comes back without cues.
 * - A pause marker splits blocks, inline or on its own line, exactly like tts_edge.py.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NESTED = /\[(en|es)\]([\s\S]*?)\[\/(?:en|es)\]/i;
const VOICE_TAG = /\[voice:([a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural)\]([\s\S]*?)\[\/voice\]/i;

export function importScript(text) {
  const warnings = [];
  // Split the way tts_edge.py does: text, pause marker, text, pause marker.
  const pieces = String(text).split(/\[pause\s+([0-9]+(?:[.,][0-9]+)?)\s*s?\]/i);

  const blocks = [];
  for (let index = 0; index < pieces.length; index++) {
    if (index % 2 === 1) {
      blocks.push({ kind: 'pause', seconds: Number(pieces[index].replace(',', '.')) });
      continue;
    }
    const body = pieces[index].trim();
    if (!body) continue;
    if (/\n\s*\n/.test(body)) warnings.push('blank line inside a speech block: tts_edge.py reads it as extra silence');
    const paragraph = body.replace(/\s*\n\s*/g, ' ');
    const cleaned = paragraph;
    const nested = cleaned.match(NESTED);
    if (nested) {
      blocks.push({ kind: 'speech', language: nested[1].toLowerCase(), text: nested[2].trim() });
      continue;
    }
    const voiced = cleaned.match(VOICE_TAG);
    if (voiced) {
      blocks.push({ kind: 'speech', voice: voiced[1], text: voiced[2].trim() });
      continue;
    }
    if (/\[(en|es|voice):?[^\]]*\]/i.test(cleaned)) warnings.push(`unparsed markup kept as text: ${cleaned.slice(0, 40)}`);
    blocks.push({ kind: 'speech', text: cleaned });
  }

  if (!blocks.length) throw new Error('script.txt has no block: expected paragraphs separated by a blank line');
  return { spec: { blocks }, warnings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , txtPath, outPath] = process.argv;
  if (!txtPath) {
    console.error('usage: node tools/script-import.mjs <script.txt> [script.json]');
    process.exit(2);
  }
  const { spec, warnings } = importScript(fs.readFileSync(txtPath, 'utf8'));
  for (const warning of warnings) console.error('warning: ' + warning);
  const json = JSON.stringify(spec, null, 2) + '\n';
  if (outPath) fs.writeFileSync(outPath, json);
  else process.stdout.write(json);
}
