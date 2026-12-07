/**
 * Changelog from the log, never from a person's memory: git commits in, Keep a Changelog section out.
 *
 * Usage:
 *   node tools/changelog.mjs --tag v0.1.0                 print the section for a tag
 *   node tools/changelog.mjs --tag v0.1.0 --write         append it to CHANGELOG.md
 *   node tools/changelog.mjs --tag v0.1.0 --check         fail when CHANGELOG.md has no matching section
 *
 * The range is `<previous tag>..<tag>` when a previous tag exists, and the whole history otherwise. Every
 * line comes from a commit subject, so a line in the file can be traced back to a commit; nothing is written
 * from memory. Types map to Keep a Changelog kinds, and types that carry no user-visible change (chore, ci,
 * build, test) are left out on purpose.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Conventional Commits type -> Keep a Changelog kind. Order is the order in the file. */
const KINDS = [
  ['Added', ['feat']],
  ['Changed', ['perf', 'refactor']],
  ['Fixed', ['fix']],
  ['Security', ['security']],
  ['Removed', ['revert']],
];

/** Types that carry no user-visible change. `docs` is here on purpose: the commit that writes this file is
 *  part of the tag it describes, and a section cannot list its own commit. Documentation work belongs in the
 *  ADRs and the handoffs, not in a release note. */
const SKIP = new Set(['chore', 'ci', 'build', 'test', 'style', 'wip', 'docs']);

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const value = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);

const tag = value('--tag');

if (!tag) {
  console.error('usage: node tools/changelog.mjs --tag vX.Y.Z [--write|--check]');
  process.exit(2);
}

/** Every tag that is not this one, nearest first. */
function previousTag() {
  try {
    const tags = execFileSync('git', ['tag', '--sort=-v:refname'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
    return tags.find((name) => name !== tag) ?? null;
  } catch {
    return null;
  }
}

/** The commit range this tag covers. */
function range() {
  const previous = previousTag();

  if (previous) {
    return `${previous}..${tag}`;
  }

  try {
    execFileSync('git', ['rev-parse', '--verify', tag], { cwd: ROOT, stdio: 'ignore' });

    return `${tag}`;
  } catch {
    return 'HEAD';
  }
}

/** Subject lines of the range, oldest first. */
function subjects() {
  const out = execFileSync('git', ['log', '--reverse', '--format=%s', range()], { cwd: ROOT, encoding: 'utf8' });

  return out.split('\n').filter(Boolean);
}

/** `type(scope): subject` -> { type, scope, subject }. An unparsable subject is skipped, not guessed at. */
function parse(line) {
  const match = /^([a-z]+)(?:\(([^)]+)\))?!?:\s+(.+)$/.exec(line);

  if (!match) {
    return null;
  }

  return { type: match[1], scope: match[2] ?? null, subject: match[3].trim() };
}

/** The markdown section for this tag. */
export function section(tagName, lines = subjects()) {
  const groups = new Map(KINDS.map(([kind]) => [kind, []]));

  for (const line of lines) {
    const commit = parse(line);

    if (!commit || SKIP.has(commit.type)) {
      continue;
    }

    const kind = KINDS.find(([, types]) => types.includes(commit.type))?.[0];

    if (!kind) {
      continue;
    }

    groups.get(kind).push(commit.scope ? `${commit.subject} (${commit.scope})` : commit.subject);
  }

  const day = new Date().toISOString().slice(0, 10);
  const body = [];

  for (const [kind, entries] of groups) {
    if (!entries.length) {
      continue;
    }

    body.push(`### ${kind}`, '', ...entries.map((entry) => `- ${entry}`), '');
  }

  return `## [${tagName.replace(/^v/, '')}] - ${day}\n\n${body.join('\n')}`.trimEnd() + '\n';
}

/** The markdown already in the file for this tag, or null. */
function existing(tagName) {
  const file = path.join(ROOT, 'CHANGELOG.md');

  if (!fs.existsSync(file)) {
    return null;
  }

  const text = fs.readFileSync(file, 'utf8');
  const marker = `## [${tagName.replace(/^v/, '')}]`;
  const start = text.indexOf(marker);

  if (start < 0) {
    return null;
  }

  const next = text.indexOf('\n## ', start + marker.length);
  const chunk = next < 0 ? text.slice(start) : text.slice(start, next);

  return chunk.trimEnd() + '\n';
}

// `realpathSync` on both sides: on macOS a temporary directory answers as /var/... through fs and as
// /private/var/... through an import URL, and the plain comparison then skips the body in silence.
const isMain = process.argv[1] !== undefined
  && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));

if (isMain) {
  const generated = section(tag);

  if (flag('--check')) {
    const present = existing(tag);
    const generatedLines = generated.split('\n').filter((line) => line.startsWith('- ')).sort();
    const presentLines = (present ?? '').split('\n').filter((line) => line.startsWith('- ')).sort();
    // Both directions: a line with no commit is an invention, and a commit with no line means the file
    // stopped matching what shipped. Same length and same sorted content proves both at once.
    const ok = present !== null && generatedLines.length === presentLines.length && generatedLines.every((line, index) => line === presentLines[index]);

    if (!ok) {
      console.error(`changelog: CHANGELOG.md carries no section for ${tag}, or it misses a commit`);
      process.exit(1);
    }

    console.log(`changelog: CHANGELOG.md covers ${tag}`);
    process.exit(0);
  }

  if (flag('--write')) {
    const file = path.join(ROOT, 'CHANGELOG.md');
    const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '# Changelog\n\n';
    const unreleased = text.indexOf('## [Unreleased]');

    if (unreleased >= 0 && text.includes(`## [${tag.replace(/^v/, '')}]`)) {
      console.error(`changelog: CHANGELOG.md already carries ${tag}`);
      process.exit(1);
    }

    const insert = unreleased >= 0
      ? (() => {
          const afterUnreleased = text.indexOf('\n## ', unreleased + 1);

          return afterUnreleased < 0 ? text.length : afterUnreleased + 1;
        })()
      : text.length;

    fs.writeFileSync(file, text.slice(0, insert) + (text.slice(0, insert).endsWith('\n\n') ? '' : '\n') + generated + '\n' + text.slice(insert));
    console.log(`changelog: wrote ${tag}`);
    process.exit(0);
  }

  process.stdout.write(generated);
}
