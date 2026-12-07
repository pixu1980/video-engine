/**
 * Is this module the program the user started, or a library another module imported?
 *
 * `process.argv[1]` is the path as the shell spelled it; `import.meta.url` is the path as the loader
 * resolved it. On macOS a temporary directory answers as `/var/...` through one and `/private/var/...`
 * through the other, so a plain comparison is false and the `if (isMain)` body never runs: a tool exits 0
 * with no output and looks like it worked. Compare real paths instead, and treat a path that cannot be
 * resolved as "not the entry point" rather than throwing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** True when the module at `importMetaUrl` was started as the program. */
export function isMain(importMetaUrl) {
  const invoked = process.argv[1];

  if (!invoked) {
    return false;
  }

  try {
    return fs.realpathSync(path.resolve(invoked)) === fs.realpathSync(fileURLToPath(importMetaUrl));
  } catch {
    return false;
  }
}
