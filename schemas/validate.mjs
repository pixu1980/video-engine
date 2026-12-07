/**
 * Small JSON Schema validator for the repo's own schemas (WS4-T3, WS6 batch).
 *
 * Scope: the subset the schemas under schemas/ use.
 *   type (single or list), const, enum, required, properties, additionalProperties (false or schema),
 *   items, minItems, maxItems, minimum, maximum, minLength, maxLength, pattern, oneOf, $ref.
 * Unknown keywords are ignored on purpose: the schemas are the contract, not this file.
 *
 * A `$ref` without a file part resolves inside the document that holds it. A `$ref` with a file part
 * resolves through the `documents` map, so a schema can point at another schema
 * (theme.schema.json -> components.json). The document a node came from travels with it, which is
 * what makes nested local refs work after a cross-file hop.
 *
 * Errors are `path: message`, with `path` a JSON path such as `sources[0]` or `verification[0].text`.
 * The empty path prints as `spec`. ADR 007 requires a closed schema: `additionalProperties: false`
 * is honored at every level.
 */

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

  if (type === 'integer') {
    return actual === 'integer';
  }

  return actual === type;
}

const join = (at, key) => (at ? `${at}.${key}` : key);
const index = (at, position) => `${at}[${position}]`;
const label = (at) => at || 'spec';

function resolve(schema, doc, documents) {
  let node = schema;
  let current = doc;
  const seen = new Set();

  while (node && node.$ref) {
    const ref = node.$ref;

    if (seen.has(ref)) {
      throw new Error(`cyclic $ref ${ref}`);
    }

    seen.add(ref);
    const [file, pointer] = ref.split('#');

    if (file) {
      if (!documents || !documents[file]) {
        throw new Error(`unresolved $ref ${ref}: no document named ${file}`);
      }

      current = documents[file];
    }

    const name = (pointer || '').replace('/$defs/', '');

    if (!current.$defs || !current.$defs[name]) {
      throw new Error(`unresolved $ref ${ref}`);
    }

    node = current.$defs[name];
  }

  return { node, doc: current };
}

function walk(value, schema, at, doc, errors, documents) {
  const resolved = resolve(schema, doc, documents);
  const node = resolved.node;
  doc = resolved.doc;

  if (!node || typeof node !== 'object') {
    return;
  }

  if (node.oneOf) {
    const local = [];

    for (const variant of node.oneOf) {
      const candidate = [];
      walk(value, variant, at, doc, candidate, documents);

      if (!candidate.length) {
        return;
      }

      local.push(candidate[0]);
    }

    errors.push(`${label(at)}: no variant matched (${local.join(' | ')})`);

    return;
  }

  if (node.const !== undefined && value !== node.const) {
    errors.push(`${label(at)}: must be ${JSON.stringify(node.const)}`);

    return;
  }

  if (node.enum && !node.enum.includes(value)) {
    errors.push(`${label(at)}: must be one of ${node.enum.join(', ')}`);

    return;
  }

  if (node.type) {
    const types = Array.isArray(node.type) ? node.type : [node.type];

    if (!types.some((type) => matchesType(value, type))) {
      errors.push(`${label(at)}: expected ${types.join(' or ')}, got ${typeOf(value)}`);

      return;
    }
  }

  if (typeof value === 'string') {
    if (node.minLength !== undefined && value.length < node.minLength) {
      errors.push(`${label(at)}: shorter than ${node.minLength}`);
    }

    if (node.maxLength !== undefined && value.length > node.maxLength) {
      errors.push(`${label(at)}: longer than ${node.maxLength} characters`);
    }

    if (node.pattern && !new RegExp(node.pattern).test(value)) {
      errors.push(`${label(at)}: does not match ${node.pattern}`);
    }
  }

  if (typeof value === 'number') {
    if (node.minimum !== undefined && value < node.minimum) {
      errors.push(`${label(at)}: below ${node.minimum}`);
    }

    if (node.maximum !== undefined && value > node.maximum) {
      errors.push(`${label(at)}: above ${node.maximum}`);
    }
  }

  if (Array.isArray(value)) {
    if (node.minItems !== undefined && value.length < node.minItems) {
      errors.push(`${label(at)}: fewer than ${node.minItems} items`);
    }

    if (node.maxItems !== undefined && value.length > node.maxItems) {
      errors.push(`${label(at)}: more than ${node.maxItems} items`);
    }

    if (node.items) {
      for (const [position, item] of value.entries()) {
        walk(item, node.items, index(label(at), position), doc, errors, documents);
      }
    }
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const properties = node.properties || {};

    for (const key of node.required || []) {
      if (!(key in value)) {
        errors.push(`${join(label(at), key)}: required`);
      }
    }

    for (const [key, entry] of Object.entries(value)) {
      // `Object.hasOwn`, not `properties[key]`: a key named `__proto__` resolves through the
      // prototype chain to Object.prototype, which is truthy, so the walk would treat it as a
      // declared property and validate it against the prototype instead of refusing it (S1).
      if (Object.hasOwn(properties, key)) {
        walk(entry, properties[key], join(label(at), key), doc, errors, documents);
      }
      else if (node.additionalProperties === false) {
        errors.push(`${label(at)}: unknown key ${key}`);
      } else if (node.additionalProperties) {
        walk(entry, node.additionalProperties, join(label(at), key), doc, errors, documents);
      }
    }
  }
}

/**
 * Validate `value` against `schema`; returns an array of `path: message`.
 * `documents` maps a file name to a parsed schema, for cross-file `$ref`.
 */
export function validate(value, schema, documents) {
  const errors = [];

  walk(value, schema, '', schema, errors, documents || {});

  return errors;
}
