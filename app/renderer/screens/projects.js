/**
 * Screen: projects (plan step WS6-T3, first in the order).
 *
 * A list from the main process, plus the detail of the selected project. Read only: this screen is
 * how the app says what exists before anything is edited.
 */
import { button, el, facts, panel } from './shared.js';

/** Screen title shown in the nav. */
export const title = 'Projects';

/** Mount the projects screen into `root`. Returns an unsubscribe when the screen listens. */
export async function mount(root, api) {
  const { shell, state } = api;
  const projects = await shell.projects.list();
  const list = el('ul', { part: 'project-list' });

  for (const project of projects) {
    const item = el('li');
    const open = button(project.slug, async () => {
      state.slug = project.slug;
      await mount(root, api);
    }, { 'data-slug': project.slug });

    item.append(open, el('span', { text: ' · ' + (project.job ? project.job.state : 'no job') }));
    list.append(item);
  }

  const detail = state.slug
    ? panel('Selected project', [
        facts([
          ['project', state.slug],
          ...(await shell.projects.read(state.slug).then((read) => [
            ['script', read.script ? read.script.split('\n')[0].slice(0, 60) + '...' : 'missing'],
            ['job', read.job ? `${read.job.stage}: ${read.job.state}` : 'none'],
            ['artifacts', String((read.artifacts?.artifacts || []).length)],
          ])),
        ]),
      ])
    : el('p', { text: 'Choose a project. The other screens use that choice.' });

  root.replaceChildren(panel('Projects (' + projects.length + ')', list), detail);
}
