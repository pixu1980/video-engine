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

/** One project, as a card that opens it. */
function card(project, onOpen, selected) {
  const open = el('button', { attrs: { type: 'button', 'data-slug': project.slug, 'aria-pressed': String(selected) } }, [
    el('strong', { part: 'card-title', text: project.title }),
    el('span', { part: 'card-slug', text: project.slug }),
    el('span', { part: 'card-meta', text: length(project.duration) + ' · ' + when(project.updated) }),
    chips(project),
  ]);

  open.addEventListener('click', () => onOpen(project.slug));

  return el('li', {}, [open]);
}

export async function mount(root, api) {
  const { shell, state } = api;
  const projects = await shell.projects.list();
  const filter = el('input', { attrs: { type: 'search', id: 'project-filter', placeholder: 'Filter projects' } });
  const list = el('ul', { part: 'project-cards' });
  const draw = () => {
    const needle = filter.value.trim().toLowerCase();
    const shown = projects.filter((project) => !needle || (project.title + ' ' + project.slug).toLowerCase().includes(needle));

    list.replaceChildren(...shown.map((project) => card(project, open, project.slug === state.slug)));
  };

  const open = (slug) => {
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
    );
  };

  filter.addEventListener('input', draw);

  root.replaceChildren(
    el('section', { attrs: { 'data-part': 'screen-panel' } }, [
      el('h2', { part: 'heading', text: 'Projects' }),
      el('label', { attrs: { 'data-part': 'field' } }, [el('span', { text: 'Filter' }), filter]),
      list,
    ]),
    detailPane,
  );

  draw();
  detail();
}
