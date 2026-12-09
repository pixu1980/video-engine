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

/** One number with its name: the shape a dashboard reads fastest. */
export function stat(label, value) {
  return el('div', { attrs: { 'data-part': 'stat' } }, [
    el('span', { part: 'stat-value', text: String(value) }),
    el('span', { part: 'stat-label', text: label }),
  ]);
}

/**
 * A picture that opens large (a dialog, not a new window), with its own close and an optional way through.
 *
 * `showModal()` gives focus trapping and Escape for free, which is why the lightbox is a `<dialog>` and not a div with a
 * high z-index. The image carries its own alt: a picture enlarged without a name is a picture a screen reader skips.
 */
export function lightbox(options = {}) {
  const picture = el('img', { attrs: { alt: '', 'data-part': 'lightbox-image' } });
  const close = el('button', { attrs: { type: 'button' }, text: 'Close' });
  const actions = [close];
  const dialog = el('dialog', { attrs: { 'data-part': 'lightbox', 'aria-label': options.label ?? 'Preview' } }, [
    picture,
    el('div', { part: 'form' }, actions),
  ]);

  close.addEventListener('click', () => dialog.close());

  if (options.onOpen && options.action) {
    const through = el('button', { attrs: { type: 'button' }, text: options.action });

    through.addEventListener('click', () => {
      dialog.close();
      options.onOpen();
    });
    actions.push(through);
  }

  return {
    dialog,
    show(src, alt) {
      picture.setAttribute('src', src);
      picture.setAttribute('alt', alt);
      dialog.showModal();
    },
  };
}
