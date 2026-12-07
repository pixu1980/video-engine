/**
 * Path and argument guards for the Electron IPC surface (WS6-T2, security item S3).
 *
 * Two rules, both defeated by a symlink if the test is textual:
 *   - a project slug names a folder under `videos/`;
 *   - a JSON URL names a file under the repository.
 *
 * Every check resolves the real path of the candidate AND of the root before comparing them, so a
 * symlink that points outside cannot pass. The module imports nothing from Electron, which is what
 * makes it testable in plain Node.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SLUG = /^[a-z0-9][a-z0-9-]*$/;

/** Real path of an existing entry, or null when it does not exist or cannot be resolved. */
function realOrNull(candidate) {
  try {
    return fs.realpathSync(candidate);
  } catch {
    return null;
  }
}

/** True when `child` is `root` or sits under it, after both are resolved for real. */
export function isInsideReal(child, root) {
  const realChild = realOrNull(child);
  const realRoot = realOrNull(root);

  if (!realChild || !realRoot) {
    return false;
  }

  return realChild === realRoot || realChild.startsWith(realRoot + path.sep);
}

/**
 * Validate a project slug and return the project folder.
 *
 * `mustExist` is the difference between reading and creating. A read needs the folder and its
 * scenes.js, and containment is proven on the resolved child. A write may create the first file of a
 * project that has no folder yet, so the slug is validated and containment is proven on the resolved
 * ROOT plus one plain segment: `realpath` cannot resolve a path that does not exist, and using it
 * there turned "new project" into "project outside the videos folder".
 */
export function resolveProject(slug, videosRoot, options = {}) {
  const mustExist = options.mustExist !== false;

  if (typeof slug !== 'string' || !SLUG.test(slug)) {
    throw new Error(`invalid project slug: ${String(slug).slice(0, 40)}`);
  }

  if (!mustExist) {
    const realRoot = realOrNull(videosRoot);

    if (!realRoot) {
      throw new Error(`videos folder not found: ${videosRoot}`);
    }

    return path.join(realRoot, slug);
  }

  const candidate = path.join(videosRoot, slug);

  if (!isInsideReal(candidate, videosRoot)) {
    throw new Error(`project outside the videos folder: ${slug}`);
  }

  const real = fs.realpathSync(candidate);

  if (!fs.existsSync(path.join(real, 'scenes.js'))) {
    throw new Error(`unknown project: ${slug}`);
  }

  return real;
}

/**
 * Validate a `file:` URL and return the real file path. The file must exist, carry one of
 * `extensions` and stay inside `repoRoot` once resolved.
 */
export function resolveRepoFile(url, repoRoot, extensions = ['.json']) {
  if (typeof url !== 'string' || !url.startsWith('file:')) {
    throw new Error('only file: URLs are accepted');
  }

  let parsed;

  try {
    parsed = new URL(url);
  } catch {
    throw new Error('invalid URL');
  }

  const candidate = path.resolve(fileURLToPath(parsed));

  // Containment first: resolving the parent answers "outside" without revealing whether the file
  // exists. The extension and the existence check come after, so the messages stay the same and the
  // renderer cannot use this call as an existence oracle.
  const parentReal = realOrNull(path.dirname(candidate));

  if (!parentReal) {
    throw new Error('path outside the repository');
  }

  const resolved = path.join(parentReal, path.basename(candidate));

  // Containment is a property of the existing parent: a missing leaf inside the repository must
  // answer "not there", not "outside".
  if (!isInsideReal(parentReal, repoRoot)) {
    throw new Error('path outside the repository');
  }

  if (!extensions.includes(path.extname(resolved).toLowerCase()) || !fs.existsSync(resolved)) {
    throw new Error('only existing ' + extensions.join('/') + ' files are served');
  }

  // S3.2: the served file is the file on disk under the repository, not a link to somewhere else.
  if (fs.lstatSync(resolved).isSymbolicLink()) {
    throw new Error('path outside the repository');
  }

  return resolved;
}

/**
 * Resolve a file served by a local static server (security item S3).
 *
 * Returns the real path, or null so the caller answers 404. A symlink whose target leaves `root` is
 * refused on the resolved path, and a symlink is refused even when it points inside: the plan asks
 * for that in S3.2, and it keeps the served tree equal to the indexed tree.
 */
export function resolveStaticFile(root, relativePath) {
  const realRoot = realOrNull(root);

  if (!realRoot || typeof relativePath !== 'string' || relativePath === '') {
    return null;
  }

  const candidate = path.resolve(realRoot, relativePath);
  const parentReal = realOrNull(path.dirname(candidate));

  if (!parentReal) {
    return null;
  }

  const resolved = path.join(parentReal, path.basename(candidate));

  if (!isInsideReal(parentReal, realRoot)) {
    return null;
  }

  let stat;

  try {
    stat = fs.lstatSync(resolved);
  } catch {
    return null;
  }

  if (stat.isSymbolicLink() || !stat.isFile()) {
    return null;
  }

  return resolved;
}

/** JSON only, kept as the named entry point the IPC surface uses. */
export function resolveRepoJsonUrl(url, repoRoot) {
  return resolveRepoFile(url, repoRoot, ['.json']);
}
