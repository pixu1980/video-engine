/**
 * Shared screen helpers (plan step WS6-T3).
 *
 * One place for the DOM primitives every screen needs, so screens stay short and the markup stays
 * semantic: elements are created by name, never by innerHTML.
 */

/** Create an element with data-part, attributes and children. */
export function el(name, options = {}, children = []) {
  const node = document.createElement(name);

  if (options.part) {
    node.dataset.part = options.part;
  }

  if (options.text !== undefined) {
    node.textContent = options.text;
  }

  for (const [key, value] of Object.entries(options.attrs || {})) {
    node.setAttribute(key, String(value));
  }

  for (const child of [].concat(children)) {
    if (child) {
      node.append(child);
    }
  }

  return node;
}

/** A labeled input bound to an object path such as `goal.topic`. */
export function field(label, value, onInput, attrs = {}) {
  const input = el('input', { attrs: { type: 'text', value: value ?? '', ...attrs } });

  input.addEventListener('input', () => onInput(input.value));

  return el('label', { attrs: { 'data-part': 'field' } }, [el('span', { text: label }), input]);
}

/** A button with one handler. */
export function button(label, onClick, attrs = {}) {
  const node = el('button', { text: label, attrs: { type: 'button', ...attrs } });

  node.addEventListener('click', onClick);

  return node;
}

/** A panel with a heading and a body. */
export function panel(title, children) {
  return el('section', { part: 'screen-panel' }, [el('h2', { text: title }), ...[].concat(children)]);
}

/** A key/value list rendered as a definition list. */
export function facts(entries) {
  // `facts`, not `screen-facts`: the CSS is the contract's home, and the screen a part belongs to is already said by
  // the enclosing [data-part="screen-panel"]. One name per component, and the emitters follow it.
  const list = el('dl', { part: 'facts' });

  for (const [key, value] of entries) {
    list.append(el('dt', { text: key }), el('dd', { text: value }));
  }

  return list;
}

/** Read a JSON file of the repository through the preload, or null when it is missing. */
export async function readRepoJson(shell, relativePath) {
  try {
    return await shell.readJson(repoUrl(relativePath));
  } catch {
    return null;
  }
}

/** The repository root as a file URL, derived from the page location (app/renderer -> repo). */
export function repoUrl(relativePath) {
  return new URL('../../' + relativePath, window.location.href).href;
}
