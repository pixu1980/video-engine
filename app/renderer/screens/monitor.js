/**
 * Monitor screen (plan WS4): what the legacy dashboard showed, computed by the main process and sent over IPC.
 *
 * The renderer cannot fetch — `connect-src 'none'` — so `shell.monitor.state()` is the only source. The screen adds no
 * live region: the shell already announces the screen name, and a second one would read every update twice.
 */
import { el } from './shared.js';

export const title = 'Monitor';

/** One row per session: the id, when it last moved, and how many events it holds. */
function rows(sessions) {
  const body = el('tbody');

  for (const session of sessions) {
    body.append(el('tr', {}, [
      el('th', { attrs: { scope: 'row' }, text: session.id.slice(0, 40) }),
      el('td', { text: String(session.events) }),
      el('td', { text: session.last ? String(session.last).slice(0, 19) : '—' }),
      el('td', { text: session.eventsTruncated ? 'clipped' : 'whole' }),
    ]));
  }

  return body;
}

/** A table with its own caption, because a caption is the panel's heading and not a second page title. */
function sessionTable(sessions) {
  return el('table', { attrs: { 'data-part': 'monitor-table' } }, [
    el('caption', { text: 'Sessions on this machine' }),
    el('thead', {}, [
      el('tr', {}, [
        el('th', { attrs: { scope: 'col' }, text: 'Session' }),
        el('th', { attrs: { scope: 'col' }, text: 'Events' }),
        el('th', { attrs: { scope: 'col' }, text: 'Last' }),
        el('th', { attrs: { scope: 'col' }, text: 'Coverage' }),
      ]),
    ]),
    rows(sessions),
  ]);
}

export async function mount(root, { shell }) {
  const panel = el('section', { attrs: { 'data-part': 'screen-panel' }, }, [
    el('h2', { part: 'heading', text: 'Monitor' }),
    el('p', { part: 'body', text: 'Read from ~/.claude, kept in memory, never sent anywhere.' }),
  ]);

  root.replaceChildren(panel);

  const state = await shell.monitor.state();
  const summary = el('dl', { part: 'facts' }, [
    el('dt', { text: 'Files scanned' }),
    el('dd', { text: String(state.truncated.filesScanned) }),
    el('dt', { text: 'Files skipped' }),
    el('dd', { text: String(state.truncated.filesSkipped) }),
    el('dt', { text: 'Sessions shown' }),
    el('dd', { text: String(state.sessions.length) }),
  ]);

  panel.append(summary);

  if (state.sessions.length) {
    panel.append(sessionTable(state.sessions));
  } else {
    panel.append(el('p', { part: 'body', text: 'No session found in the sessions folder.' }));
  }

  if (state.truncated.files) {
    // The flag, said in words: a bounded view that does not say it is bounded is the worse of the two.
    panel.append(el('p', { part: 'screen-status', text: 'This view is bounded: older sessions are not shown.' }));
  }
}
