/**
 * Monitor screen (plan WS4 and WS5): what the legacy dashboard showed, plus the controls the product added.
 *
 * The renderer cannot fetch — `connect-src 'none'` — so `shell.monitor.state()` is the only source of state, and
 * every action goes through an IPC channel. The screen adds no live region: the shell already announces the screen
 * name, and a second one would read every update twice.
 */
import { el, lightbox, stat } from './shared.js';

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

/** The numbers a person opens the monitor for, in one row. */
function statsRow(monitor) {
  return el('div', { attrs: { 'data-part': 'stats' } }, [
    stat('projects', monitor.projects?.length ?? 0),
    stat('sessions shown', monitor.sessions.length),
    stat('files scanned', monitor.truncated.filesScanned),
    stat('files skipped', monitor.truncated.filesSkipped),
  ]);
}

/** A heading, then whatever the panel holds. */
function section(heading, children) {
  return el('section', { attrs: { 'data-part': 'screen-panel' } }, [el('h2', { part: 'heading', text: heading }), ...[].concat(children)]);
}

/** One button that runs an IPC call and prints what came back, so a refusal is visible where it happened. */
function action(label, run) {
  const out = el('pre', { part: 'screen-status', text: '' });
  const control = el('button', { attrs: { type: 'button' }, text: label });

  control.addEventListener('click', async () => {
    control.disabled = true;
    out.textContent = 'working...';

    try {
      out.textContent = await run();
    } catch (error) {
      out.textContent = 'refused: ' + String(error.message || error).slice(0, 300);
    } finally {
      control.disabled = false;
    }
  });

  return el('div', { part: 'form' }, [control, out]);
}

/** The storyboard frames of the selected project, each with the alt text a screen reader needs. */
/** The project the panels describe: the selected one, or the first the scan found, because the monitor is the landing screen. */
function activeSlug(state) {
  return state.slug ?? state.monitor?.projects?.[0]?.slug ?? null;
}

async function storyboardPanel(shell, state, go) {
  const slug = activeSlug(state);
  const project = (state.monitor?.projects ?? []).find((entry) => entry.slug === slug);
  const frames = project?.storyboard ?? [];

  if (!frames.length) {
    return section('Storyboard', [el('p', { part: 'body', text: 'No storyboard frame yet. Render stills to make one.' })]);
  }

  const view = lightbox({ label: 'Storyboard frame', onOpen: () => go && go('Review'), action: 'Open in Review' });
  const list = el('ul', { part: 'gallery' });

  for (const frame of frames) {
    try {
      const src = await shell.projects.media({ slug, relative: 'storyboard/' + frame.name });
      const when = frame.seconds === null ? '' : ' at ' + frame.seconds.toFixed(1) + 's';
      const alt = 'scene ' + frame.scene + when;
      const shot = el('button', { attrs: { type: 'button', 'data-part': 'shot', 'aria-label': 'Open ' + alt } }, [
        el('img', { attrs: { src, alt, loading: 'lazy' } }),
        el('span', { part: 'shot-label', text: alt }),
      ]);

      shot.addEventListener('click', () => view.show(src, alt));
      list.append(el('li', {}, [shot]));
    } catch {
      // A frame the app may not read is left out: a broken image is worse than one fewer thumbnail.
    }
  }

  return section('Storyboard', [list, view.dialog]);
}

/** The voice, played from the file on disk. No autoplay: the a11y guardrail fails on it, and so should we. */
async function voicePanel(shell, state) {
  const slug = activeSlug(state);

  if (!slug) {
    return section('Voice', [el('p', { part: 'body', text: 'Pick a project first.' })]);
  }

  try {
    const src = await shell.projects.media({ slug, relative: 'audio/voice.mp3' });

    return section('Voice', [el('audio', { attrs: { controls: '', preload: 'none', src } })]);
  } catch {
    return section('Voice', [el('p', { part: 'body', text: 'No voice for this project.' })]);
  }
}

/** How much session text the monitor may carry (privacy F1). The modes come from the main process, not from here. */
async function privacyPanel(shell) {
  const current = await shell.privacy.get();
  const select = el('select', { attrs: { id: 'session-text', 'data-part': 'privacy-mode' } });

  for (const mode of current.modes) {
    select.append(el('option', { attrs: { value: mode }, text: mode }));
  }

  select.value = current.sessionText;

  const status = el('p', { part: 'screen-status', text: 'Stored in dashboard/config.json. This mode decides what the monitor shows.' });

  select.addEventListener('change', async () => {
    try {
      const saved = await shell.privacy.set({ sessionText: select.value });
      status.textContent = 'Saved: session text is ' + saved.sessionText + '.';
    } catch (error) {
      status.textContent = 'refused: ' + String(error.message || error).slice(0, 300);
    }
  });

  return section('Privacy', [el('label', { attrs: { 'data-part': 'field' } }, [el('span', { text: 'Session text' }), select]), status]);
}

/** Erasure (ADR 005): the dry run first, and the real run only once it has listed something. */
function purgePanel(shell, state) {
  let listed = false;
  const run = el('button', { attrs: { type: 'button', disabled: '' }, text: 'Purge' });
  const out = el('pre', { part: 'screen-status', text: '' });
  const dry = el('button', { attrs: { type: 'button' }, text: 'Dry run' });

  dry.addEventListener('click', async () => {
    out.textContent = 'working...';

    try {
      const result = await shell.purge.run({ slug: activeSlug(state) });
      out.textContent = result.out || result.err || 'nothing to remove';
      listed = /would remove/.test(result.out);
      run.disabled = !listed;
    } catch (error) {
      out.textContent = 'refused: ' + String(error.message || error).slice(0, 300);
    }
  });

  run.addEventListener('click', async () => {
    out.textContent = 'working...';

    try {
      const result = await shell.purge.run({ slug: activeSlug(state), yes: true });
      out.textContent = result.out || result.err || 'nothing removed';
      run.disabled = true;
      listed = false;
    } catch (error) {
      out.textContent = 'refused: ' + String(error.message || error).slice(0, 300);
    }
  });

  return section('Erase', [
    el('p', { part: 'body', text: 'Removes the voice, the renders and the transcripts. The scenes and the brief stay.' }),
    el('div', { part: 'form' }, [dry, run]),
    out,
    el('p', { part: 'body', text: listed ? '' : 'The purge button unlocks after a dry run lists something.' }),
  ]);
}

/** A masked copy per text file (ADR 016): the original is never rewritten. */
function exportPanel(shell, state) {
  const files = ['transcript.txt', 'spoken-text.txt', 'report.md'];
  const out = el('pre', { part: 'screen-status', text: '' });

  return section('Export a masked copy', [
    ...files.map((name) =>
      action('Export ' + name, async () => {
        const result = await shell.export.run({ slug: activeSlug(state), name });

        return result.out || result.err || 'nothing written';
      }),
    ),
    out,
  ]);
}

/** Whether the synthetic-media note is on for the selected project (ADR 006). */
function disclosurePanel(state) {
  const slug = activeSlug(state);
  const project = (state.monitor?.projects ?? []).find((entry) => entry.slug === slug);
  const on = project ? project.disclosure : true;

  return section('Synthetic media', [
    el('p', { part: 'body', text: on ? 'On: the render draws the note by default.' : 'Off: this project sets disclosure: false in scenes.js.' }),
    el('p', { part: 'body', text: 'The text is drawn inside the frame, static, above the safe margin (ADR 016).' }),
  ]);
}

/** Which project the panels describe. Without this the monitor silently picks the first one, which is a guess. */
function projectPicker(state, remount) {
  const projects = state.monitor?.projects ?? [];

  if (!projects.length) {
    return el('p', { part: 'body', text: 'No project yet: the panels below describe nothing.' });
  }

  const select = el('select', { attrs: { id: 'monitor-project', 'data-part': 'project-picker' } });

  for (const project of projects) {
    select.append(el('option', { attrs: { value: project.slug }, text: project.slug }));
  }

  select.value = activeSlug(state) ?? projects[0].slug;
  select.addEventListener('change', () => {
    state.slug = select.value;
    remount();
  });

  return el('label', { attrs: { 'data-part': 'field' } }, [el('span', { text: 'Project' }), select]);
}

export async function mount(root, { shell, state, go }) {
  const remount = () => mount(root, { shell, state, go });
  const panel = el('section', { attrs: { 'data-part': 'screen-panel' } }, [
    el('h2', { part: 'heading', text: 'Monitor' }),
    el('p', { part: 'body', text: 'Read from ~/.claude, kept in memory, never sent anywhere.' }),
  ]);

  root.replaceChildren(panel);

  const monitor = await shell.monitor.state();
  state.monitor = monitor;
  state.truncated = monitor.truncated;

  panel.append(projectPicker(state, remount));
  panel.append(statsRow(monitor));

  if (monitor.sessions.length) {
    panel.append(sessionTable(monitor.sessions));
  } else {
    panel.append(el('p', { part: 'body', text: 'No session found in the sessions folder.' }));
  }

  if (state.truncated.files) {
    // The flag, said in words: a bounded view that does not say it is bounded is the worse of the two.
    panel.append(el('p', { part: 'screen-status', text: 'This view is bounded: older sessions are not shown.' }));
  }

  panel.append(await storyboardPanel(shell, state, go));

  // The controls are one grid, not six stacked boxes: a dashboard a person scans rather than scrolls.
  panel.append(
    el('div', { attrs: { 'data-part': 'controls' } }, [
      await voicePanel(shell, state),
      await privacyPanel(shell),
      purgePanel(shell, state),
      exportPanel(shell, state),
      disclosurePanel(state),
    ]),
  );
}
