/**
 * Screen: script (plan step WS6-T3).
 *
 * The block model from schemas/script.schema.json: a speech block has text, a pause block has
 * seconds. Save validates in main and rebuilds script.txt through tools/script-compile.mjs.
 */
import { button, el, panel, readRepoJson } from './shared.js';

/** Screen title shown in the nav. */
export const title = 'Script';

/** Mount the script screen into `root`. Returns an unsubscribe when the screen listens. */
export async function mount(root, api) {
  const { shell, state } = api;
  const existing = state.slug ? await readRepoJson(shell, 'videos/' + state.slug + '/script.json') : null;
  const draft = existing || { blocks: [{ kind: 'speech', text: '' }] };
  const status = el('p', { part: 'screen-status', text: '' });
  const blocks = el('div', { part: 'blocks' });

  const render = () => {
    blocks.replaceChildren();

    for (const [index, block] of draft.blocks.entries()) {
      const isPause = block.kind === 'pause';
      const input = el('input', { attrs: { type: 'text', value: isPause ? String(block.seconds) : block.text } });
      const remove = button('Remove', () => {
        draft.blocks.splice(index, 1);

        render();
      });

      input.addEventListener('input', () => {
        if (isPause) {
          block.seconds = Number(input.value) || 0;
        } else {
          block.text = input.value;
        }
      });

      blocks.append(el('div', { part: 'block' }, [el('span', { text: isPause ? 'pause' : 'speech' }), input, remove]));
    }
  };

  render();

  const addSpeech = button('Add speech', () => {
    draft.blocks.push({ kind: 'speech', text: '' });
    render();
  });

  const addPause = button('Add pause', () => {
    draft.blocks.push({ kind: 'pause', seconds: 1 });
    render();
  });

  const save = button('Save script', async () => {
    try {
      const result = await shell.projects.write({ kind: 'script', slug: state.slug, spec: draft });
      status.textContent = 'saved ' + result.wrote.join(', ') + (result.warnings.length ? ' (' + result.warnings.length + ' warnings)' : '');
    } catch (error) {
      status.textContent = String(error.message || error).slice(0, 240);
    }
  }, { 'data-action': 'save-script' });

  root.replaceChildren(
    panel('Script for ' + (state.slug || 'a project'), [blocks, el('p', {}, [addSpeech, addPause, save]), status]),
  );
}
