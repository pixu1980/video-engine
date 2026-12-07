/**
 * Hardening for JSON that came from outside (security item S1, plan step WS1-T1).
 *
 * The schema says what a document may contain. This says what a document may cost: a size, a depth, a
 * string length, a node count, and the keys that must never be interpreted as structure. A model can
 * produce a document that satisfies every schema and still exhausts the process, or carries
 * `__proto__` and pollutes an object on the way in.
 *
 * Two rules, both cheap and both enforced before the schema runs:
 *   - no `__proto__`, `prototype` or `constructor` key, at any depth;
 *   - bounded size, depth, string length and node count.
 *
 * Refuses, never repairs: a document that needs fixing is a document to look at.
 *
 * Two functions, one word apart in what they do: `hardenJson` RETURNS a problem list,
 * `assertSafeJson` THROWS. The first line of each says which.
 */

/** Defaults sized for the documents this repository reads: scenes, briefs, scripts, source records. */
export const LIMITS = {
  bytes: 1024 * 1024,
  depth: 24,
  stringLength: 100 * 1024,
  nodes: 200000,
  keys: 2000,
};

/** Keys that would be interpreted as structure by `Object.assign`, JSON.parse or a merge. */
const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor']);


/**
 * RETURNING variant: every problem found, as `path: message`. An empty array means the document is
 * within budget. It does not throw, which is the difference a reader must see before the body.
 */
export function hardenJson(value, limits = {}) {
  const budget = { ...LIMITS, ...limits };
  const problems = [];
  let nodes = 0;

  const walk = (node, where, depth) => {
    nodes++;

    if (nodes > budget.nodes) {
      if (problems.length === 0 || !problems[problems.length - 1].includes('too many nodes')) {
        problems.push(where + ': too many nodes (limit ' + budget.nodes + ')');
      }

      return;
    }

    if (depth > budget.depth) {
      problems.push(where + ': deeper than ' + budget.depth);

      return;
    }

    if (typeof node === 'string') {
      if (node.length > budget.stringLength) {
        problems.push(where + ': string longer than ' + budget.stringLength);
      }

      return;
    }

    if (node === null || typeof node !== 'object') {
      return;
    }

    if (Array.isArray(node)) {
      for (const [index, item] of node.entries()) {
        walk(item, where + '[' + index + ']', depth + 1);
      }

      return;
    }

    const keys = Object.keys(node);

    if (keys.length > budget.keys) {
      problems.push(where + ': more than ' + budget.keys + ' keys');
    }

    for (const key of keys) {
      if (FORBIDDEN.has(key)) {
        problems.push(where + '.' + key + ': forbidden key');

        continue;
      }

      walk(node[key], where + '.' + key, depth + 1);
    }
  };

  walk(value, 'spec', 0);

  // Serialize only when the shape is already acceptable: stringify on a hostile document is work the
  // caller asked us not to do.
  if (!problems.length) {
    const size = Buffer.byteLength(JSON.stringify(value), 'utf8');

    if (size > budget.bytes) {
      problems.push('spec: larger than ' + budget.bytes + ' bytes (' + size + ')');
    }
  }

  return problems;
}

/**
 * THROWING variant: hardening then schema, one call so the order cannot be got wrong. Throws
 * `document refused: …` on a cost or structure problem, or `document is not valid: …` on a schema one.
 */
export function assertSafeJson(value, validate, schema, limits) {
  const problems = hardenJson(value, limits);

  if (problems.length) {
    const error = new Error('document refused: ' + problems.join(' | '));
    error.problems = problems;

    throw error;
  }

  const errors = validate ? validate(value, schema) : [];

  if (errors.length) {
    const invalid = new Error('document is not valid: ' + errors.join(' | '));

    invalid.errors = errors;

    throw invalid;
  }

  return value;
}
