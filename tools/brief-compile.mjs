#!/usr/bin/env node
/**
 * Render brief.md from a brief spec (plan step WS4-T3).
 *
 *   import { compileBrief } from './tools/brief-compile.mjs';
 *   const { markdown, warnings } = compileBrief(spec);
 *
 * CLI:
 *   node tools/brief-compile.mjs brief.json            # prints brief.md
 *   node tools/brief-compile.mjs brief.json brief.md   # writes the file
 *
 * Output is deterministic: sections in a fixed order, rows in input order, no timestamps.
 * A brief without sources and without claims produces a warning, because then nothing proves the
 * content of the video.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from '../schemas/validate.mjs';
import { hardenJson } from '../schemas/harden.mjs';
import { isMain } from '../app/entry.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'schemas', 'brief.schema.json'), 'utf8'));


/**
 * Schema validation plus the rules a JSON Schema cannot express: a claim must point at a declared
 * source, and two sources cannot share an id. Unknown keys are rejected by the schema itself
 * (additionalProperties: false), which is the ADR 007 requirement.
 */
export function validateBrief(spec) {
  const problems = hardenJson(spec);

  if (problems.length) {
    throw new Error('spec refused: ' + problems.join(' | '));
  }

  const errors = validate(spec, SCHEMA);

  if (errors.length) {
    return errors;
  }

  const sourceIds = new Set();

  for (const [position, source] of (spec.sources || []).entries()) {
    if (!source.id) {
      continue;
    }

    if (sourceIds.has(source.id)) {
      errors.push(`sources[${position}].id: duplicate ${source.id}`);
    }

    sourceIds.add(source.id);
  }

  // Use-time check (privacy F5): a source record is validated when it is written and never again, so a brief that
  // cites third-party material has to state the license and the basis itself. A url without both is refused here,
  // which is the moment a render would start using the excerpt.
  for (const [position, source] of (spec.sources || []).entries()) {
    if (!source.url) {
      continue;
    }

    if (!source.lawfulBasis) {
      errors.push(`sources[${position}]: a source with a url needs a lawfulBasis, chosen and never inferred`);
    }

    if (!source.license) {
      errors.push(`sources[${position}]: a source with a url needs the license it states`);
    }
  }

  for (const [position, claim] of (spec.claims || []).entries()) {
    if (claim.sourceId && !sourceIds.has(claim.sourceId)) {
      errors.push(`claims[${position}].sourceId: ${claim.sourceId} is not in sources`);
    }
  }

  return errors;
}

const cell = (value) => String(value ?? '').replaceAll(/\|/g, '\\|').replaceAll(/\n/g, ' ');

/** Render brief.md from a brief spec. Throws with `error.errors` when the spec is invalid.
 *  @param {object} spec parsed brief spec
 *  @returns {{ markdown: string, warnings: string[] }}
 */
export function compileBrief(spec) {
  const errors = validateBrief(spec);

  if (errors.length) {
    const error = new Error('brief spec is not valid:\n  ' + errors.join('\n  '));
    error.errors = errors;
    throw error;
  }

  const warnings = [];

  if (!(spec.sources || []).length) {
    warnings.push('no sources: nothing proves where the facts come from');
  }

  if (!(spec.claims || []).length) {
    warnings.push('no claims: the brief does not say what must not be invented');
  }

  for (const claim of spec.claims || []) {
    if (claim.status === 'unverified' && !claim.sourceId) {
      warnings.push(`claim without source: ${claim.text.slice(0, 40)}`);
    }
  }

  const lines = [];
  lines.push(`# Brief — ${spec.slug}`);
  const meta = [
    spec.date ? `Date: ${spec.date}` : null,
    spec.profile ? `Profile: ${spec.profile}` : null,
    spec.format ? `Format: ${spec.format}` : null,
    spec.language ? `Language: ${spec.language}` : null,
  ].filter(Boolean);

  if (meta.length) {
    lines.push(meta.join(' · '));
  }

  lines.push('');

  lines.push('## Goal');
  lines.push(`- Topic: ${spec.goal.topic}`);

  if (spec.goal.audience) {
    lines.push(`- Audience / subject: ${spec.goal.audience}`);
  }

  if (spec.goal.outcome) {
    lines.push(`- The viewer should be able to: ${spec.goal.outcome}`);
  }

  lines.push('');

  if (spec.audio) {
    lines.push('## Audio');

    if (spec.audio.source) {
      lines.push(`- Source: ${spec.audio.source}`);
    }

    if (spec.audio.file) {
      lines.push(`- File: ${spec.audio.file}`);
    }

    if (spec.audio.duration !== undefined) {
      lines.push(`- Duration: ${spec.audio.duration}s`);
    }

    lines.push('');
  }

  if (spec.style) {
    lines.push('## Style');

    if (spec.style.theme) {
      lines.push(`- Theme: ${spec.style.theme}`);
    }

    for (const reference of spec.style.references || []) lines.push(`- Reference: ${reference}`);
    lines.push('');
  }

  if ((spec.sources || []).length) {
    lines.push('## Sources');
    lines.push('| id | title | url | license | fetched | lawful basis | hash |');
    lines.push('| --- | --- | --- | --- | --- | --- | --- |');

    for (const source of spec.sources) {
      lines.push(
        `| ${cell(source.id ?? '')} | ${cell(source.title)} | ${cell(source.url ?? '')} | ${cell(source.license ?? '')} | ` +
          `${cell(source.fetchedAt ?? '')} | ${cell(source.lawfulBasis ?? '')} | ${cell(source.excerptHash ?? '')} |`,
      );
    }

    lines.push('');
  }

  if ((spec.claims || []).length) {
    lines.push('## Claims');
    lines.push('| claim | source | status |');
    lines.push('| --- | --- | --- |');

    for (const claim of spec.claims) {
      lines.push(`| ${cell(claim.text)} | ${cell(claim.sourceId ?? '')} | ${cell(claim.status ?? 'unverified')} |`);
    }

    lines.push('');
  }

  if ((spec.structure || []).length) {
    lines.push('## Structure (scenes with timings)');
    lines.push('| # | id | start | end | content | components |');
    lines.push('| --- | --- | --- | --- | --- | --- |');

    for (const [index, row] of spec.structure.entries()) {
      lines.push(
        `| ${index + 1} | ${cell(row.id)} | ${cell(row.start)} | ${cell(row.end ?? '')} | ${cell(row.content ?? '')} | ` +
          `${cell((row.components || []).join(', '))} |`,
      );
    }

    lines.push('');
  }

  lines.push('## To verify');

  if ((spec.verification || []).length) {
    for (const item of spec.verification) {
      if (typeof item.text !== 'string') {
        throw new Error('verification item without text reached the renderer');
      }

      lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}${item.owner ? ` (${item.owner})` : ''}`);
    }
  } else {
    lines.push('- (nothing listed)');
  }

  lines.push('');

  if ((spec.revisions || []).length) {
    lines.push('## Revision log');

    for (const revision of spec.revisions) lines.push(`- ${revision}`);
    lines.push('');
  }

  return { markdown: lines.join('\n'), warnings };
}

if (isMain(import.meta.url)) {
  const [, , specPath, outPath] = process.argv;

  if (!specPath) {
    console.error('usage: node tools/brief-compile.mjs <brief.json> [brief.md]');
    process.exit(2);
  }

  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const { markdown, warnings } = compileBrief(spec);

  for (const warning of [...new Set(warnings)]) console.error('warning: ' + warning);

  if (outPath) {
    fs.writeFileSync(outPath, markdown);
  }
  else process.stdout.write(markdown);
}
