/**
 * Screen: projects, rebuilt as a list a person can read (WS6 markup pass, owner's redesign).
 *
 * The first version printed slugs and 'no job'. A project has a title, a length, a state and a date, so it shows those:
 * a card per project with the facts that decide what to open, a filter, and a detail pane for the one chosen.
 */
import { el } from './shared.js';

export const title = 'Projects';

/** How long, in words a person reads. */
function length(seconds) {
  if (!seconds) {
    return 'no voice yet';
  }

  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);

  return minutes + ':' + String(rest).padStart(2, '0');
}

/** The last time the project changed, as a date. */
function when(ms) {
  if (!ms) {
    return '—';
  }

  return new Date(ms).toISOString().slice(0, 10);
}

/** One chip per state the project is in: what exists, and what the last job did. */
function chips(project) {
  const list = el('ul', { part: 'chips' });
  const add = (text, state) => list.append(el('li', { part: 'chip', attrs: { 'data-state': state }, text }));

  if (project.hasFinal) {
    add('final', 'ok');
  } else if (project.hasVideo) {
    add('video', 'ok');
  }

  add(project.hasVoice ? 'voice' : 'no voice', project.hasVoice ? 'ok' : 'idle');
  add(project.hasScript ? 'script' : 'no script', project.hasScript ? 'ok' : 'idle');

  if (project.job) {
    add(project.job.stage + ': ' + project.job.state, project.job.state === 'done' ? 'ok' : 'run');
  }

  return list;
}

/** The first picture a project has: the contact sheet, or the first still. Null when it has none. */
function previewOf(project) {
  if (project.preview) {
    return project.preview;
  }

  return null;
}

/** A thumbnail that opens Review, or a placeholder that says why there is none. */
async function thumb(shell, project, onPreview) {
  const relative = previewOf(project);

  if (!relative) {
    // The English promos were never rendered to stills, and an empty box would read as a broken app rather than as a
    // project without a preview. The sentence names the reason and the button that fixes it.
    return el('div', { part: 'thumb-missing' }, [
      el('span', { text: 'No preview yet' }),
      el('span', { part: 'thumb-hint', text: 'render stills to see one' }),
    ]);
  }

  try {
    const src = await shell.projects.media({ slug: project.slug, relative });
    const image = el('img', {
      attrs: { src, alt: project.title + ': preview of the storyboard', loading: 'lazy', 'data-part': 'thumb-image' },
    });
    const open = el('button', { attrs: { type: 'button', 'data-part': 'thumb', 'aria-label': 'Open ' + project.title + ' in Review' } }, [image]);

    open.addEventListener('click', (event) => {
      event.stopPropagation();
      onPreview(project.slug);
    });

    return open;
  } catch {
    return el('div', { part: 'thumb-missing' }, [el('span', { text: 'Preview unavailable' })]);
  }
}

/** One project, as a card that opens it. */
function card(project, onOpen, selected) {
  const open = el('button', { attrs: { type: 'button', 'data-slug': project.slug, 'aria-pressed': String(selected) } }, [
    el('strong', { part: 'card-title', text: project.title }),
    el('span', { part: 'card-slug', text: project.slug }),
    el('span', { part: 'card-meta', text: length(project.duration) + ' · ' + when(project.updated) }),
    chips(project),
  ]);

  open.addEventListener('click', () => onOpen(project.slug));

  const item = el('li', {}, [open]);

  return { item, open: () => open, project };
}

export async function mount(root, api) {
  const { shell, state, go } = api;
  const projects = await shell.projects.list();
  const filter = el('input', { attrs: { type: 'search', id: 'project-filter', placeholder: 'Filter projects' } });
  const list = el('ul', { part: 'project-cards' });

  const openInReview = (slug) => {
    state.slug = slug;

    // The thumbnail belongs to Review: that is the screen that shows the stills, the QA and the artifacts.
    return go ? go('Review') : Promise.resolve();
  };

  const draw = async () => {
    const needle = filter.value.trim().toLowerCase();
    const shown = projects.filter((project) => !needle || (project.title + ' ' + project.slug).toLowerCase().includes(needle));
    const items = [];

    for (const project of shown) {
      const built = card(project, select, project.slug === state.slug);
      const picture = await thumb(shell, project, openInReview);

      built.item.prepend(picture);
      items.push(built.item);
    }

    list.replaceChildren(...items);
  };

  const select = (slug) => {
    state.slug = slug;
    draw();
    detail();
  };

  const detailPane = el('aside', { part: 'detail', attrs: { 'aria-label': 'Selected project' } });
  const detail = () => {
    const project = projects.find((entry) => entry.slug === state.slug);

    if (!project) {
      detailPane.replaceChildren(el('p', { part: 'body', text: 'Choose a project: the other screens use that choice.' }));

      return;
    }

    detailPane.replaceChildren(
      el('h2', { part: 'heading', text: project.title }),
      el('p', { part: 'card-meta', text: project.slug + ' · ' + length(project.duration) + ' · updated ' + when(project.updated) }),
      chips(project),
      el('p', { part: 'body', text: 'Open the preview to see this project in Review, or press Render to make one.' }),
    );
  };

  filter.addEventListener('input', () => {
    draw();
  });

  root.replaceChildren(
    el('section', { attrs: { 'data-part': 'screen-panel' } }, [
      el('h2', { part: 'heading', text: 'Projects' }),
      el('label', { attrs: { 'data-part': 'field' } }, [el('span', { text: 'Filter' }), filter]),
      list,
    ]),
    detailPane,
  );

  await draw();
  detail();
}
