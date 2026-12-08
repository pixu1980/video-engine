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
import * as monitor from './screens/monitor.js';

// The monitor is first: it is the surface that says what this machine holds, and the owner's goal is to land there.
const SCREENS = [monitor, projects, brief, script, sources, render, review];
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
    // `go` lets a screen open another one: a thumbnail belongs to Review, and a person who clicks it expects to land
    // there rather than to be told to navigate themselves.
    const go = (title) => {
      const target = SCREENS.findIndex((screen) => screen.title === title);

      return target >= 0 ? show(target) : Promise.resolve();
    };
    const unsubscribe = await SCREENS[index].mount(main, { shell, state, go });

    if (typeof unsubscribe === 'function') {
      unmounts.push(unsubscribe);
    }
  } catch (error) {
    main.replaceChildren(el('p', { part: 'screen-error', text: String(error.message || error).slice(0, 300) }));
  }

  // `aria-current="page"` marks the active screen and leaves every button focusable. `disabled` used to mark it, which
  // removed the current item from the tab order and told a screen reader the control was unavailable (finding U3).
  for (const [position] of SCREENS.entries()) {
    const current = nav.querySelector(`[data-screen="${position}"]`);

    if (!current) {
      continue;
    }

    if (position === active) {
      current.setAttribute('aria-current', 'page');
    } else {
      current.removeAttribute('aria-current');
    }
  }

  // The screen is announced by the live region and reachable by the keyboard: focus moves to the region itself, not to
  // its heading, because focusing the heading after the announcement makes a screen reader read the change twice.
  if (typeof main.focus === 'function') {
    main.focus();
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
    const item = el('button', {
      text: screen.title,
      attrs: { type: 'button', 'data-screen': String(position), 'aria-controls': 'screen' },
    });

    item.addEventListener('click', () => show(position));
    nav.append(item);
  }

  await show(0);
}

boot();
