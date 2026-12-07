// SPDX-License-Identifier: MIT
/**
 * Third-party notices: which packages this project depends on, what they are licensed under, and whether they
 * travel with what a person downloads.
 *
 * Usage:
 *   node tools/notices.mjs            print the table
 *   node tools/notices.mjs --write    write docs/third-party/notices.md
 *   node tools/notices.mjs --check    fail when the file and the lockfile disagree, in either direction
 *
 * The list is generated from `pnpm-lock.yaml` and each package's installed `package.json`, never from memory:
 * the lockfile decides what exists, the manifest decides under what license. A package whose license field is
 * missing or `UNKNOWN` fails the check, because a notice nobody wrote is a notice a downstream user cannot
 * rely on (ADR 014).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../app/entry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCK = path.join(ROOT, 'pnpm-lock.yaml');
const TARGET = path.join(ROOT, 'docs', 'third-party', 'notices.md');

/** The delivery forms this repository actually supports. The "ships" column means nothing without them. */
export const DISTRIBUTION = [
  'a source checkout: `git clone`, then `pnpm install`, then `pnpm app`; the app runs from this checkout and no bundle is packaged yet',
  'an Electron bundle, when one is packaged: Electron\'s own notices travel inside it, as `LICENSES.chromium.html`',
  'the Playwright browser binaries, downloaded by `pnpm exec playwright install`: used by the render tool, not shipped in the app',
];

/** Packages that end up inside the app a person runs.
 *
 * The question is what ships, not what `package.json` calls a dependency: `electron` is a devDependency
 * because it arrives at install time, and it is nonetheless the framework the app is made of, so its notices
 * travel in the bundle. `playwright` is a regular dependency because the render tool imports it, and it is not
 * part of the app. Both answers are the opposite of what the manifest fields would suggest.
 */
const SHIPS = new Set(['electron']);

/** Browser binaries: installed by Playwright, absent from the lockfile, the largest third-party surface here. */
export const BROWSERS = [
  ['Chromium', 'BSD-3-Clause and others, notices inside the download', 'Playwright download'],
  ['Firefox', 'MPL-2.0, notices inside the download', 'Playwright download'],
  ['WebKit', 'LGPL-2.1 and others, notices inside the download', 'Playwright download'],
];

/** Directions the copy may take: a bundled Electron build ships the engine, this source tree does not. */
// The set ADR 014 accepts: permissive, plus MPL-2.0, which is file-level copyleft and therefore safe to
// depend on without shipping our source. BlueOak-1.0.0 is here because `graceful-fs` carries it: it is
// permissive and not OSI-approved, and the ADR says which of the two facts decides.
const ACCEPTABLE = /^(MIT|ISC|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|0BSD|CC0-1\.0|Unlicense|Python-2\.0|MPL-2\.0|BlueOak-1\.0\.0)$/;

/** `name@version` keys of the locked packages. */
export function lockedPackages() {
  const text = fs.readFileSync(LOCK, 'utf8');
  const start = text.indexOf('\npackages:\n');

  if (start < 0) {
    throw new Error('notices: pnpm-lock.yaml carries no packages block');
  }

  const end = text.indexOf('\nsnapshots:', start);
  const block = text.slice(start, end < 0 ? undefined : end);
  const keys = [];
  const pattern = /^ {2}'?([^':\n]+(?:'[^':\n]+)?)@([^':\n]+)'?:\s*$/gm;

  for (const match of block.matchAll(pattern)) {
    keys.push({ name: match[1], version: match[2] });
  }

  return keys;
}

/** The license field of an installed package, or null when it cannot be read.
 *
 * pnpm keeps a package in `node_modules/.pnpm/<name>@<version>/node_modules/<name>/`, not at the top level, so
 * the direct path is the fallback and the store is the usual case. A path that resolves to no manifest is a
 * missing license, not a missing package: the lockfile already said the package exists.
 */
export function licenseOf(name, version) {
  // A pnpm store directory carries the peer-resolution suffix, so the exact name@version is a prefix of it:
  // `@eslint-community+eslint-utils@4.10.1_eslint@9.39.1_supports-color@7.2.0_`.
  const storeRoot = path.join(ROOT, 'node_modules', '.pnpm');
  const prefix = name.replace('/', '+') + '@' + version;
  const entry = fs.existsSync(storeRoot)
    ? fs.readdirSync(storeRoot).find((dir) => dir === prefix || dir.startsWith(prefix + '_') || dir.startsWith(prefix + '('))
    : undefined;
  const store = entry ? path.join(storeRoot, entry, 'node_modules', name, 'package.json') : '';
  const direct = path.join(ROOT, 'node_modules', name, 'package.json');
  const manifest = store && fs.existsSync(store) ? store : direct;

  if (!fs.existsSync(manifest)) {
    return null;
  }

  const parsed = JSON.parse(fs.readFileSync(manifest, 'utf8'));

  return typeof parsed.license === 'string' ? parsed.license : null;
}

/** Rows, sorted by package name, plus the packages whose license is missing or unknown. */
export function rows() {
  const seen = new Map();
  const unknown = [];

  for (const entry of lockedPackages()) {
    if (seen.has(entry.name)) {
      continue;
    }

    const license = licenseOf(entry.name, entry.version.split('(')[0]);

    if (license === null || /^UNKNOWN$/i.test(license)) {
      unknown.push(entry.name + '@' + entry.version);
    }

    seen.set(entry.name, { name: entry.name, version: entry.version, license: license ?? 'UNKNOWN', ships: SHIPS.has(entry.name) });
  }

  return { rows: [...seen.values()].sort((left, right) => left.name.localeCompare(right.name)), unknown };
}

/** The markdown artifact. Every cell comes from the lockfile or an installed manifest. */
export function render({ rows: entries, unknown }) {
  const lines = [
    '# Third-party notices',
    '',
    'Generated by `tools/notices.mjs` from `pnpm-lock.yaml` and each installed `package.json`. Do not edit by hand:',
    '`node tools/notices.mjs --check` fails when this file and the lockfile disagree, in either direction.',
    '',
    'This file is not [NOTICE](../../NOTICE): that one credits the upstream project this fork derives from, and',
    'these are the third-party packages the project itself uses.',
    '',
    '## What is distributed',
    '',
    ...DISTRIBUTION.map((line) => '- ' + line),
    '',
    'The "Ships in the app" column follows from those forms, and it answers one question: does this package end',
    'up in the program a person runs? `electron` does, because the app is made of it; `playwright` does not,',
    'because only the render tool imports it. The manifest fields would give both answers backwards.',
    '',
    '## Packages in the lockfile',
    '',
    '| Package | Version | License | Ships in the app |',
    '| --- | --- | --- | --- |',
  ];

  for (const entry of entries) {
    lines.push('| `' + entry.name + '` | ' + entry.version + ' | ' + entry.license + ' | ' + (entry.ships ? 'yes' : 'no') + ' |');
  }

  lines.push(
    '',
    '## Browser binaries',
    '',
    'Playwright downloads these at install time. They are not in the lockfile and nothing here ships them, but they',
    'are the largest third-party surface in the project, so leaving them out would be a quiet omission. Each download',
    'carries its own notice files; the table says where to look, not what they say.',
    '',
    '| Browser | License | Where the notices are |',
    '| --- | --- | --- |',
    ...BROWSERS.map(([name, license, where]) => '| ' + name + ' | ' + license + ' | ' + where + ' |'),
    '',
    '`node_modules/playwright-core/.local-browsers/` holds them in this tree, and the browser download directory',
    'holds them on any other machine.',
    '',
    '## When this list is wrong',
    '',
    'A license that is `UNKNOWN` or missing fails the gate. The fallback is not "record it anyway": refuse the',
    'addition, or pin an alternative package, and record the decision in an ADR (ADR 014).',
    '',
    '## Where the notices live at runtime',
    '',
    '- A source checkout: this file, in the repository, and each package\'s own `LICENSE` under `node_modules/`.',
    '- An Electron bundle, once one is built: `Electron.app/Contents/Resources/LICENSES.chromium.html` ships inside',
    '  the framework, and an `extraResources` entry must copy this file into the app so the list travels with it.',
    '- A Playwright browser: inside the downloaded browser directory, as listed above.',
    '',
  );

  if (unknown.length) {
    lines.push('Unresolved licenses: ' + unknown.join(', '), '');
  }

  return lines.join('\n');
}

/** Does the committed file match what the lockfile says now? Both directions, like the changelog gate. */
export function check() {
  const current = rows();
  const expected = render(current).split('\n').filter((line) => line.startsWith('| `'));

  if (current.unknown.length) {
    return { ok: false, reason: 'no license for ' + current.unknown.join(', ') };
  }

  if (!fs.existsSync(TARGET)) {
    return { ok: false, reason: 'docs/third-party/notices.md does not exist' };
  }

  const present = fs.readFileSync(TARGET, 'utf8').split('\n').filter((line) => line.startsWith('| `'));

  if (present.length !== expected.length) {
    return { ok: false, reason: 'the file lists ' + present.length + ' packages, the lockfile has ' + expected.length };
  }

  const missing = expected.filter((line) => !present.includes(line));

  if (missing.length) {
    return { ok: false, reason: 'the file is missing or has stale rows: ' + missing.slice(0, 3).join(' ; ') };
  }

  const invented = present.filter((line) => !expected.includes(line));

  if (invented.length) {
    return { ok: false, reason: 'the file carries rows no lockfile entry backs: ' + invented.slice(0, 3).join(' ; ') };
  }

  const unacceptable = current.rows.filter((entry) => !ACCEPTABLE.test(entry.license));

  if (unacceptable.length) {
    return { ok: false, reason: 'license outside the accepted set: ' + unacceptable.map((entry) => entry.name + ' ' + entry.license).join(', ') };
  }

  return { ok: true, count: current.rows.length };
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);

  if (argv.includes('--check')) {
    const result = check();

    if (!result.ok) {
      console.error('notices: ' + result.reason);
      process.exit(1);
    }

    console.log('notices: ' + result.count + ' packages match the lockfile');
    process.exit(0);
  }

  if (argv.includes('--write')) {
    fs.mkdirSync(path.dirname(TARGET), { recursive: true });
    fs.writeFileSync(TARGET, render(rows()));
    console.log('notices: wrote ' + path.relative(ROOT, TARGET));
    process.exit(0);
  }

  process.stdout.write(render(rows()));
}
