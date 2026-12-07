/**
 * Screen: brief (plan step WS6-T3).
 *
 * The form is generated from schemas/brief.schema.json, so a field exists because the schema says so.
 * Save validates in the main process and rebuilds brief.md through tools/brief-compile.mjs.
 */
import { button, el, field, panel, readRepoJson } from './shared.js';

/** Screen title shown in the nav. */
export const title = 'Brief';

const DRAFT = { goal: {} };

/** Mount the brief screen into `root`. Returns an unsubscribe when the screen listens. */
export async function mount(root, api) {
  const { shell, state } = api;
  const schema = await readRepoJson(shell, 'schemas/brief.schema.json');
  const existing = state.slug ? await readRepoJson(shell, 'videos/' + state.slug + '/brief.json') : null;
  const draft = Object.assign({}, DRAFT, existing || {}, { slug: state.slug || (existing && existing.slug) || '' });
  const status = el('p', { part: 'screen-status', text: '' });

  if (!schema || !schema.properties) {
    root.replaceChildren(el('p', { text: 'brief schema not readable from the repository' }));

    return;
  }

  const inputs = [];

  for (const name of Object.keys(schema.properties)) {
    if (name === 'sources' || name === 'claims' || name === 'verification' || name === 'structure') {
      continue;
    }

    if (name === 'goal') {
      for (const goalName of Object.keys(schema.properties.goal.properties)) {
        inputs.push(field('goal.' + goalName, draft.goal[goalName], (value) => {
          draft.goal[goalName] = value;
        }));
      }

      continue;
    }

    inputs.push(field(name, draft[name], (value) => {
      draft[name] = value;
    }));
  }

  const save = button('Save brief', async () => {
    draft.slug = state.slug || draft.slug;
    draft.sources = draft.sources || [];
    draft.claims = draft.claims || [];

    try {
      const result = await shell.projects.write({ kind: 'brief', slug: draft.slug, spec: draft });
      status.textContent = 'saved ' + result.wrote.join(', ');
    } catch (error) {
      status.textContent = String(error.message || error).slice(0, 240);
    }
  }, { 'data-action': 'save-brief' });

  root.replaceChildren(
    panel('Brief for ' + (state.slug || 'a project'), [el('div', { part: 'form' }, inputs), save, status]),
  );
}
