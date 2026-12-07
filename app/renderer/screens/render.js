/**
 * Screen: render (plan step WS6-T3).
 *
 * Starts a job through the preload and shows the events the runner emits: the contract from
 * docs/contracts/job-protocol.md, seen from the UI.
 */
import { button, el, panel } from './shared.js';

/** Screen title shown in the nav. */
export const title = 'Render';

const STAGES = ['render', 'tts', 'mux', 'transcribe'];

/** Mount the render screen into `root`. Returns an unsubscribe when the screen listens. */
export async function mount(root, api) {
  const { shell, state } = api;
  const log = el('ol', { part: 'job-events' });
  const status = el('p', { part: 'screen-status', text: '' });
  const select = el('select', { attrs: { 'data-part': 'stage' } });

  for (const stage of STAGES) {
    select.append(el('option', { text: stage, attrs: { value: stage } }));
  }

  const args = el('input', { attrs: { type: 'text', placeholder: '--scale 0.5 --fps 15', 'data-part': 'args' } });
  const unsubscribe = shell.jobs.on((payload) => {
    if (payload.slug !== state.slug) {
      return;
    }

    const event = payload.event;
    const line = event.event + (event.state ? ' ' + event.state : '') + (event.message ? ' ' + event.message : '') + (event.done !== undefined ? ' ' + event.done + '/' + event.total : '');

    log.append(el('li', { text: line.slice(0, 120) }));
  });

  const start = button('Start job', async () => {
    try {
      const started = await shell.jobs.start({ project: state.slug, stage: select.value, args: args.value.split(/\s+/).filter(Boolean) });

      status.textContent = 'started ' + started.stage + ' pid ' + started.pid;
    } catch (error) {
      status.textContent = String(error.message || error).slice(0, 240);
    }
  }, { 'data-action': 'start-job' });
  const stop = button('Stop job', async () => {
    try {
      await shell.jobs.stop(state.slug);
      status.textContent = 'stop requested';
    } catch (error) {
      status.textContent = String(error.message || error).slice(0, 240);
    }
  }, { 'data-action': 'stop-job' });

  root.replaceChildren(
    panel('Render ' + (state.slug || 'a project'), [
      el('p', {}, [select, args, start, stop]),
      status,
      log,
    ]),
  );

  return () => unsubscribe();
}
