/**
 * Compile a declarative scene spec into scenes.js (plan step WS2-T3, ADR 001).
 *
 *   import { compile } from './schemas/compile.mjs';
 *   const { code, warnings } = compile(spec);
 *
 * CLI:
 *   node schemas/compile.mjs spec.json            # prints scenes.js to stdout
 *   node schemas/compile.mjs spec.json scenes.js  # writes the file
 *
 * Validation covers the subset the catalog needs: type, const, enum, required,
 * additionalProperties, minItems/maxItems, minimum/maximum, maxLength, pattern, items,
 * oneOf (dispatched on `component`) and $ref into components.json. A full JSON Schema
 * validator (ajv) is the alternative; it would add a dependency, so it waits for a decision.
 *
 * Output is deterministic: fixed key order, two-space indent, no timestamps. Same spec gives
 * the same text, byte for byte.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hardenJson } from './harden.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = JSON.parse(fs.readFileSync(path.join(HERE, 'components.json'), 'utf8'));
const SCHEMA = JSON.parse(fs.readFileSync(path.join(HERE, 'scene.schema.json'), 'utf8'));

const TOP_ORDER = ['width', 'height', 'fps', 'duration', 'tail', 'seed', 'theme', 'themeOverrides', 'transparent', 'transition', 'audio', 'images', 'include'];
const SCENE_ORDER = ['id', 'start', 'end', 'note', 'transition'];

function resolveRef(ref, doc) {
  const [file, pointer] = ref.split('#');
  const root = file ? (file === 'components.json' ? CATALOG : SCHEMA) : doc;
  const name = pointer.replace('/$defs/', '');

  if (!root.$defs || !root.$defs[name]) {
    throw new Error(`unresolved $ref: ${ref}`);
  }

  return { schema: root.$defs[name], doc: root };
}

function deref(node, doc) {
  let current = node;
  let currentDoc = doc;
  const guard = new Set();

  while (current && current.$ref) {
    const key = current.$ref + '@' + (currentDoc.$id || 'root');

    if (guard.has(key)) {
      throw new Error(`cyclic $ref: ${current.$ref}`);
    }

    guard.add(key);
    const next = resolveRef(current.$ref, currentDoc);
    current = next.schema;
    currentDoc = next.doc;
  }

  return { schema: current, doc: currentDoc };
}

function typeOf(value) {
  if (value === null) {
    return 'null';
  }

  if (Array.isArray(value)) {
    return 'array';
  }

  if (typeof value === 'number') {
    return Number.isInteger(value) ? 'integer' : 'number';
  }

  return typeof value;
}

function matchesType(value, type) {
  const actual = typeOf(value);

  if (type === 'number') {
    return actual === 'number' || actual === 'integer';
  }

  return actual === type;
}

function validate(value, schema, where, errors, doc = SCHEMA) {
  const resolved = deref(schema, doc);
  const s = resolved.schema;
  doc = resolved.doc;

  if (!s) {
    return;
  }

  if (s.oneOf) {
    const dispatch = s.oneOf.some((variant) => {
      const v = deref(variant, doc).schema;

      return Boolean(v.properties && v.properties.component);
    });

    if (dispatch) {
      const picked = s.oneOf.filter((variant) => {
        const v = deref(variant, doc).schema;
        const wanted = v.properties && v.properties.component;

        if (!wanted) {
          return true;
        }

        const name = wanted.const || (wanted.enum && wanted.enum[0]);

        return value && value.component === name;
      });

      if (picked.length === 1) {
        validate(value, picked[0], where, errors, doc);

        return;
      }

      errors.push(`${where}: unknown component ${JSON.stringify(value && value.component)}`);

      return;
    }

    const failures = [];

    for (const variant of s.oneOf) {
      const local = [];
      validate(value, variant, where, local, doc);

      if (!local.length) {
        return;
      }

      failures.push(local[0]);
    }

    errors.push(`${where}: no variant matched (${failures.join(' | ')})`);

    return;
  }

  if (s.const !== undefined && value !== s.const) {
    errors.push(`${where}: must be ${JSON.stringify(s.const)}`);

    return;
  }

  if (s.enum && !s.enum.includes(value)) {
    errors.push(`${where}: must be one of ${s.enum.join(', ')}`);

    return;
  }

  if (s.type && !matchesType(value, s.type)) {
    errors.push(`${where}: expected ${s.type}, got ${typeOf(value)}`);

    return;
  }

  if (typeof value === 'string') {
    if (s.maxLength && value.length > s.maxLength) {
      errors.push(`${where}: longer than ${s.maxLength} characters`);
    }

    if (s.pattern && !new RegExp(s.pattern).test(value)) {
      errors.push(`${where}: does not match ${s.pattern}`);
    }
  }

  if (typeof value === 'number') {
    if (s.minimum !== undefined && value < s.minimum) {
      errors.push(`${where}: below ${s.minimum}`);
    }

    if (s.maximum !== undefined && value > s.maximum) {
      errors.push(`${where}: above ${s.maximum}`);
    }
  }

  if (Array.isArray(value)) {
    if (s.minItems !== undefined && value.length < s.minItems) {
      errors.push(`${where}: fewer than ${s.minItems} items`);
    }

    if (s.maxItems !== undefined && value.length > s.maxItems) {
      errors.push(`${where}: more than ${s.maxItems} items`);
    }

    if (s.items) {
      for (const [index, item] of value.entries()) {
        validate(item, s.items, `${where}[${index}]`, errors, doc);
      }
    }
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const props = s.properties || {};

    for (const key of s.required || []) {
      if (!(key in value)) {
        errors.push(`${where}: missing ${key}`);
      }
    }

    for (const [key, entry] of Object.entries(value)) {
      if (props[key]) {
        validate(entry, props[key], `${where}.${key}`, errors, doc);
      }
      else if (s.additionalProperties === false) {
        errors.push(`${where}: unknown key ${key}`);
      }
    }
  }
}

function checkSpec(spec) {
  const problems = hardenJson(spec);

  if (problems.length) {
    throw new Error('spec refused: ' + problems.join(' | '));
  }

  const errors = [];
  validate(spec, SCHEMA, 'spec', errors);
  const ids = new Set();

  for (const scene of spec.scenes || []) {
    if (ids.has(scene.id)) {
      errors.push(`scenes: duplicate id ${scene.id}`);
    }

    ids.add(scene.id);

    for (const element of scene.elements || []) {
      const entry = CATALOG['x-palette'][element.component];

      if (!entry) {
        errors.push(`scenes.${scene.id}: component ${element.component} is not in the palette`);
      }
    }
  }

  return errors;
}

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const key = (name) => (IDENT.test(name) ? name : JSON.stringify(name));
const quote = (value) => JSON.stringify(value);
const isPlainObject = (value) => value && typeof value === 'object' && !Array.isArray(value);

function literal(value, indent = 0) {
  if (Array.isArray(value)) {
    if (!value.length) {
      return '[]';
    }

    const inline = value.every((item) => item === null || typeof item !== 'object') && JSON.stringify(value).length < 70;

    if (inline) {
      return '[' + value.map((item) => quote(item)).join(', ') + ']';
    }

    const pad = ' '.repeat(indent + 2);

    return '[' + '\n' + value.map((item) => pad + literal(item, indent + 2)).join(',\n') + '\n' + ' '.repeat(indent) + ']';
  }

  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();

    return '{ ' + keys.map((name) => `${key(name)}: ${literal(value[name], indent + 2)}`).join(', ') + ' }';
  }

  return quote(value);
}

function optionsText(options) {
  const entries = Object.entries(options)
    .filter(([key]) => key !== 'component')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  if (!entries.length) {
    return '';
  }

  return '{ ' + entries.map(([name, value]) => `${key(name)}: ${literal(value)}`).join(', ') + ' }';
}

function componentCall(element) {
  const options = optionsText(element);

  return options ? `C.${element.component}(ctx, S, ${options});` : `C.${element.component}(ctx, S);`;
}

function emitScene(scene) {
  const head = SCENE_ORDER.filter((key) => key in scene)
    .map((name) => `${key(name)}: ${literal(scene[name])}`)
    .join(', ');
  const body = scene.elements.map((element) => '      ' + componentCall(element));

  const open = `    { ${head}, draw(ctx, S) {`;

  return [open, ...body, '    } },'].join('\n');
}

function emitOverlay(element) {
  const options = optionsText(element);

  return `    (ctx, S) => ${options ? `C.${element.component}(ctx, S, ${options})` : `C.${element.component}(ctx, S)`},`;
}

/** Compile a scene spec into scenes.js text. Throws with `error.errors` when the spec is invalid.
 *  @param {object} spec       parsed scene spec
 *  @param {object} [options]  `{ source }` names the spec in the generated header
 *  @returns {{ code: string, warnings: string[] }}
 */
export function compile(spec, options = {}) {
  const errors = checkSpec(spec);

  if (errors.length) {
    const error = new Error('spec is not valid:\n  ' + errors.join('\n  '));
    error.errors = errors;
    throw error;
  }

  const warnings = [];

  if (spec.duration === 'audio' || spec.duration === undefined) {
    warnings.push('duration "audio" needs words.json in the project, otherwise the render stops');
  }

  for (const scene of spec.scenes) {
    for (const field of ['start', 'end']) {
      const value = scene[field];

      if (typeof value === 'string' && value.startsWith('@')) {
        warnings.push(`scene ${scene.id}: cue ${value} on ${field} is not verified until the project has words.json`);
      }
    }

    for (const element of scene.elements) {
      for (const value of Object.values(element)) {
        if (typeof value === 'string' && value.startsWith('@')) {
          warnings.push(`scene ${scene.id}: cue ${value} is not verified until the project has words.json`);
          break;
        }
      }
    }
  }

  const head = TOP_ORDER.filter((name) => name in spec).map((name) => `  ${key(name)}: ${literal(spec[name])},`);
  const lines = [
    `/* Generated by schemas/compile.mjs${options.source ? ' from ' + options.source : ''}. Do not edit: edit the spec instead. */`,
    'const { C } = JSV;',
    '',
    'JSV.defineVideo({',
    ...head,
    '  scenes: [',
    ...spec.scenes.map(emitScene),
    '  ],',
  ];

  if (spec.overlays && spec.overlays.length) {
    lines.push('  overlays: [', ...spec.overlays.map(emitOverlay), '  ],');
  }

  if (spec.sfx && spec.sfx.length) {
    const events = spec.sfx.map((event) => {
      const keys = Object.keys(event).sort();

      return '    ' + '{ ' + keys.map((name) => `${key(name)}: ${literal(event[name])}`).join(', ') + ' },';
    });
    lines.push('  sfx: () => [', ...events, '  ],');
  }

  lines.push('});', '');

  return { code: lines.join('\n'), warnings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , specPath, outPath] = process.argv;

  if (!specPath) {
    console.error('usage: node schemas/compile.mjs <spec.json> [scenes.js]');
    process.exit(2);
  }

  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const { code, warnings } = compile(spec, { source: path.basename(specPath) });

  for (const warning of [...new Set(warnings)]) console.error('warning: ' + warning);

  if (outPath) {
    fs.writeFileSync(outPath, code);
  }
  else process.stdout.write(code);
}
