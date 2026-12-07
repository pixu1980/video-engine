// SPDX-License-Identifier: MIT
/**
 * ESM entry for the engine (plan step WS1-T1).
 *
 * The runtime is a factory: `createRuntime({ document, canvas })` in runtime.js returns the API.
 * `engine/index.html` is the browser shim: it creates the instance, installs the components and
 * exposes `window.__renderAt` for scripts/render.mjs.
 *
 * This module gives that surface named exports. It binds the instance that already exists on the
 * host, so it works after the shim ran (browser) or after a host passed its own `JSV`.
 *
 * Usage:
 *   import { createEngine, renderAt } from './engine/index.js';
 *   const engine = createEngine();
 *   renderAt(4);            // through the bound host
 */

const NOT_READY = 'createEngine: runtime not loaded. Load engine/runtime.js and engine/components.js first, or pass { JSV }.';

/** Bind the engine surface. `host` defaults to the browser window. */
export function createEngine(host = typeof window !== 'undefined' ? window : {}) {
  const JSV = host && host.JSV;

  if (!JSV || typeof JSV.renderAt !== 'function') {
    throw new Error(NOT_READY);
  }

  return {
    boot: () => JSV.boot(),
    defineVideo: (video) => JSV.defineVideo(video),
    renderAt: (t) => JSV.renderAt(t),
    setScale: (scale) => JSV.setScale(scale),
    cue: (phrase, options) => JSV.cue(phrase, options),
    normalize: (text) => JSV.norm(text),
    themes: JSV.themes,
    components: JSV.C,
    ease: JSV.ease,
    raw: JSV,
  };
}

/** Render one frame on the bound host. Throws when no runtime is loaded. */
export function renderAt(t) {
  return createEngine().renderAt(t);
}

/** True when a runtime is bound on the given host. */
export function isReady(host = typeof window !== 'undefined' ? window : {}) {
  return Boolean(host && host.JSV && typeof host.JSV.renderAt === 'function');
}

function lazySurface(pick, label) {
  return new Proxy(
    {},
    {
      get(_target, key) {
        if (!isReady()) {
          throw new Error(`${label}["${String(key)}"]: ${NOT_READY}`);
        }

        return pick()[key];
      },
      has(_target, key) {
        return isReady() && key in pick();
      },
      ownKeys() {
        return isReady() ? Reflect.ownKeys(pick()) : [];
      },
      getOwnPropertyDescriptor(_target, key) {
        if (!isReady() || !(key in pick())) {
          return undefined;
        }

        return { value: pick()[key], enumerable: true, configurable: true, writable: false };
      },
      set(_target, key, value) {
        pick()[key] = value;

        return true;
      },
    },
  );
}

/** Theme map, resolved on access: `themes.dark-tech`, `Object.keys(themes)`. */
export const themes = lazySurface(() => createEngine().themes, 'themes');

/** Component map, resolved on access: `components.title`, `Object.keys(components)`. */
export const components = lazySurface(() => createEngine().components, 'components');
