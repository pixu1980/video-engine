/**
 * Renderer entry (plan step WS6-T3): router over the five screens.
 *
 * No framework, no classes: a nav with one button per screen, a single <main data-part="screen">,
 * and each screen is a module that mounts into it. The selected project lives in `state`, so the
 * screens agree without a store.
 */
import { el } from './screens/shared.js';
import * as projects from './screens/projects.js';
import * as brief from './screens/brief.js';
import * as script from './screens/script.js';
import * as render from './screens/render.js';
import * as review from './screens/review.js';
import * as sources from './screens/sources.js';

const SCREENS = [projects, brief, script, sources, render, review];
const shell = globalThis.shell;
const state = { slug: null };
const main = document.querySelector('[data-part="main"]');
const nav = document.querySelector('[data-part="nav"]');
const unmounts = [];
let active = 0;

function setPart(name, value) {
  const node = document.querySelector(`[data-part="${name}"]`);

  if (node) {
    node.textContent = value;
  }
}

async function show(index) {
  active = index;
  setPart('screen-name', SCREENS[index].title);

  for (const unsubscribe of unmounts.splice(0)) {
    unsubscribe();
  }

  main.replaceChildren(el('p', { text: 'loading...' }));

  try {
    const unsubscribe = await SCREENS[index].mount(main, { shell, state });

    if (typeof unsubscribe === 'function') {
      unmounts.push(unsubscribe);
    }
  } catch (error) {
    main.replaceChildren(el('p', { part: 'screen-error', text: String(error.message || error).slice(0, 300) }));
  }

  for (const [position] of SCREENS.entries()) {
    const current = nav.querySelector(`[data-screen="${position}"]`);

    if (current) {
      current.disabled = position === active;
    }
  }
}

async function boot() {
  setPart('version', shell ? shell.version : 'no preload');
  setPart('platform', shell ? shell.platform : 'no preload');

  if (!shell) {
    setPart('screen-error', 'the preload did not load');

    return;
  }

  for (const [position, screen] of SCREENS.entries()) {
    const item = el('button', { text: screen.title, attrs: { type: 'button', 'data-screen': String(position) } });

    item.addEventListener('click', () => show(position));
    nav.append(item);
  }

  await show(0);
}

boot();
