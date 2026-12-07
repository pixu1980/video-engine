/**
 * Brief compiler contract (plan step WS4-T3, FIX-1 and FIX-2 from the sidecar review 2026-12-06T1340Z).
 *
 * The schema is the contract, so the compiler must reject what schemas/brief.schema.json forbids:
 * unknown keys at every level, a missing required field, a claim that points at no source.
 *
 * Run: node --test tests/node/
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { compileBrief } from '../../tools/brief-compile.mjs';

const validBrief = () => ({
  slug: 'probe-brief',
  date: '2026-12-05',
  profile: 'explainer-generic',
  format: 'short',
  language: 'it-IT',
  goal: { topic: 'a topic', audience: 'developers', outcome: 'install it' },
  audio: { source: 'edge-tts', file: 'audio/voice.mp3', duration: 120.3 },
  style: { theme: 'institutional', references: ['a reference'] },
  sources: [{ id: 'site', title: 'Site', url: 'https://example.test', license: 'MIT', fetchedAt: '2026-12-05', excerptHash: 'a1b2c3d4e5f60718', lawfulBasis: 'cc-license' }],
  claims: [{ id: 'slogan', text: 'a slogan', sourceId: 'site', status: 'verified' }],
  verification: [{ text: 'check the logo license', owner: 'owner', done: false }],
  structure: [{ id: 'cover', start: '0', end: '6.1', content: 'cover', components: ['panel'] }],
  revisions: ['05/12: first draft'],
});

test('a valid brief renders every section', () => {
  const { markdown, warnings } = compileBrief(validBrief());

  for (const heading of ['# Brief — probe-brief', '## Goal', '## Audio', '## Style', '## Sources', '## Claims', '## Structure', '## To verify', '## Revision log']) {
    assert.ok(markdown.includes(heading), 'missing section ' + heading);
  }
  assert.ok(!markdown.includes('undefined'), 'no undefined in the output');
  assert.deepEqual(warnings, []);
});

test('an unknown key in sources is rejected with its path', () => {
  const spec = validBrief();
  spec.sources[0].nope = true;
  assert.throws(
    () => compileBrief(spec),
    (error) => {
      assert.ok(error.errors.includes('spec.sources[0]: unknown key nope'), error.errors.join(' | '));

      return true;
    },
  );
});

test('an unknown key in claims is rejected with its path', () => {
  const spec = validBrief();
  spec.claims[0].bogus = 1;
  assert.throws(() => compileBrief(spec), /spec\.claims\[0\]: unknown key bogus/);
});

test('a verification item without text is rejected, never rendered as undefined', () => {
  const spec = validBrief();
  spec.verification = [{ claim: 'c1', status: 'supported' }];
  assert.throws(
    () => compileBrief(spec),
    (error) => {
      assert.ok(error.errors.includes('spec.verification[0].text: required'), error.errors.join(' | '));
      assert.ok(error.errors.includes('spec.verification[0]: unknown key claim'));

      return true;
    },
  );
});

test('a claim that points at no declared source is rejected', () => {
  const spec = validBrief();
  spec.claims[0].sourceId = 'ghost';
  assert.throws(() => compileBrief(spec), /claims\[0\]\.sourceId: ghost is not in sources/);
});

test('a brief without sources and claims warns instead of failing', () => {
  const { warnings } = compileBrief({ slug: 'minimal', goal: { topic: 't' } });
  assert.ok(warnings.some((warning) => warning.startsWith('no sources')));
  assert.ok(warnings.some((warning) => warning.startsWith('no claims')));
});
