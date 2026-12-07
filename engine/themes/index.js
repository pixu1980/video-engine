/**
 * Theme registry and validation (sidecar decision B1, ADR 007).
 *
 * This module is the single place that knows the theme contract: it validates a theme against
 * schemas/theme.schema.json, which points at the token list in schemas/components.json.
 *
 * The two schema documents are imported as JSON, not fetched: a schema is code, so it ships with the
 * module and needs no origin. Theme data is different, and `loadThemes(loader, base)` takes the loader
 * as an argument: the browser passes fetch, the Electron renderer passes a preload-backed reader
 * (ADR 003, decision B2 with the preload API).
 */
import themeSchema from '../../schemas/theme.schema.json' with { type: 'json' };
import components from '../../schemas/components.json' with { type: 'json' };
import { validate } from '../../schemas/validate.mjs';

const DOCUMENTS = { 'components.json': components };

/** Validate one theme document. Returns [] when it matches the token contract. */
export function validateTheme(name, theme) {
  const errors = validate(theme, themeSchema, DOCUMENTS);

  return errors.map((error) => {
    const separator = error.indexOf(': ');
    const path = separator >= 0 ? error.slice(0, separator) : error;
    const message = separator >= 0 ? error.slice(separator + 2) : 'invalid';

    return `${path.replace(/^spec/, `themes.${name}`)}: ${message}`;
  });
}

async function defaultLoader(url) {
  if (typeof fetch !== 'function') {
    throw new Error('loadThemes: no fetch in this host, pass a loader');
  }

  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`loadThemes: ${url} returned ${response.status}`);
  }

  return response.json();
}

/**
 * Load `index.json` plus every theme file and validate each one.
 * `loader` takes a URL string and returns parsed JSON. `base` is a URL ending with a slash,
 * resolved against this module; the default is the folder this file lives in.
 */
export async function loadThemes(loader, base = './') {
  const read = loader || defaultLoader;
  const root = new URL(base, import.meta.url);
  const manifest = await read(new URL('index.json', root).href);
  const names = Array.isArray(manifest.themes) ? manifest.themes : [];

  if (!names.length) {
    throw new Error('themes: index.json lists no theme');
  }

  const themes = {};

  for (const name of names) {
    const theme = await read(new URL(`${name}.json`, root).href);
    const errors = validateTheme(name, theme);

    if (errors.length) {
      throw new Error('themes: invalid theme\n  ' + errors.join('\n  '));
    }

    themes[name] = theme;
  }

  return {
    themes,
    themeNames: names,
    defaultTheme: manifest.default && themes[manifest.default] ? manifest.default : names[0],
  };
}
