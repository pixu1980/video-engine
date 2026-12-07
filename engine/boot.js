// SPDX-License-Identifier: MIT
/* Browser shim (WS1-T3, WS3-T2): the page creates the runtime through the factory, installs the
 * component families through the barrel and exposes the hooks scripts/render.mjs waits for.
 *
 * External on purpose: an inline <script type="module"> is blocked by `script-src 'self'`, the CSP
 * the Electron shell sets. The boot order is unchanged: the hooks exist before boot() runs, because
 * render.mjs calls __renderAt as soon as the page is ready (WS6-T4, finding 2).
 */
import { createComponents } from './components.js';
import { validateTheme } from './themes/index.js';

const canvas = document.getElementById('c');
const engine = window.createRuntime({ document, canvas });

engine.themeValidator = validateTheme;
engine.C = createComponents(engine);
window.JSV = engine;
window.__renderAt = (t) => {
  engine.renderAt(t);

  return true;
};
window.__setScale = (s) => engine.setScale(s);
await engine.boot();
