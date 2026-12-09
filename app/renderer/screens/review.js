/**
 * Screen: review (plan steps WS6-T3 and WS8-T4).
 *
 * Three things a reviewer needs in one place: the sheet of frames, the artifacts a run produced, and
 * the QA items that failed with a link to the exact frame. Everything is read through the guarded
 * preload calls, so the screen shows what exists instead of rescanning a folder.
 *
 * The pure helpers are exported and tested in Node without a window: a report that says "pass" when
 * nothing was measured is the defect the QA gate exists to catch, and it must not need Electron to
 * be caught.
 */
import { el, lightbox, panel, repoUrl, stat } from './shared.js';

/** Screen title shown in the nav. */
export const title = 'Review';

/** The sheets a project may have, in the order a person reads them. */
const SHEETS = ['storyboard/_board.png', 'out/stills/_board.png', 'out/sheet.png'];

/** The failed checks, in the order the report lists them. */
export function failuresOf(qa) {
  if (!qa || !Array.isArray(qa.checks)) {
    return [];
  }

  return qa.checks.filter((check) => check.status === 'fail');
}

/** One line per failure: what failed, where, and why. A failure without a scene keeps its detail. */
export function failureLine(check) {
  const where = check.scene ? 'scene ' + check.scene : check.caption ? 'caption ' + check.caption : 'project';
  const why = check.detail || '';

  return check.id + ' · ' + where + ' · ' + why;
}

/** The still file for a scene, from the stills index, or null when the scene has no frame. */
export function frameFor(index, sceneId) {
  if (!index || !Array.isArray(index.frames) || !sceneId) {
    return null;
  }

  const hit = index.frames.find((frame) => frame.scene === sceneId);

  return hit ? hit.file : null;
}

/** Sheets that the project actually has, as relative paths. */
export function sheetsOf(available) {
  return SHEETS.filter((relative) => available.includes(relative));
}

/** Read a project file through the preload, or null when it is absent. */
async function readProjectJson(shell, slug, relative) {
  try {
    return await shell.readJson(repoUrl('videos/' + slug + '/' + relative));
  } catch (error) {
    return null;
  }
}

/** One artifact: what it is, which stage wrote it, and how large it is. */
function artifactTable(artifacts) {
  const body = el('tbody');

  for (const artifact of artifacts) {
    body.append(el('tr', {}, [
      el('th', { attrs: { scope: 'row' }, text: artifact.path }),
      el('td', { text: artifact.stage }),
      el('td', { text: String(artifact.bytes) }),
    ]));
  }

  return el('table', { attrs: { 'data-part': 'artifact-table' } }, [
    el('caption', { text: 'What this run produced' }),
    el('thead', {}, [
      el('tr', {}, [
        el('th', { attrs: { scope: 'col' }, text: 'File' }),
        el('th', { attrs: { scope: 'col' }, text: 'Stage' }),
        el('th', { attrs: { scope: 'col' }, text: 'Bytes' }),
      ]),
    ]),
    body,
  ]);
}

/** The QA verdict as three numbers, because a reviewer looks for the failures first and the counts after. */
function qaStats(qa) {
  const summary = qa?.summary ?? { pass: 0, fail: 0, skip: 0 };

  return el('div', { attrs: { 'data-part': 'stats' } }, [
    stat('pass', summary.pass),
    stat('fail', summary.fail),
    stat('skip', summary.skip),
  ]);
}

/** Each failure with its frame, so a reader sees the wrong thing rather than reading about it. */
async function failureList(shell, slug, qa, index) {
  const view = lightbox({ label: 'Frame for a failed check' });
  const list = el('ul', { part: 'attention' });

  for (const check of failuresOf(qa)) {
    const row = el('li', { attrs: { 'data-part': 'failure' } }, [el('span', { part: 'failure-line', text: failureLine(check) })]);
    const file = frameFor(index, check.scene);

    if (file) {
      try {
        const src = await shell.projects.asset(repoUrl('videos/' + slug + '/out/stills/' + file));
        const open = el('button', { attrs: { type: 'button', 'data-part': 'shot', 'aria-label': 'Open the frame for ' + check.id } }, [
          el('img', { attrs: { src, alt: 'frame for ' + (check.scene ?? check.id), loading: 'lazy' } }),
        ]);

        open.addEventListener('click', () => view.show(src, 'frame for ' + (check.scene ?? check.id)));
        row.append(open);
      } catch (error) {
        /* the frame is named but unreadable: the line already says which scene failed */
      }
    }

    list.append(row);
  }

  return { list, view };
}

export async function mount(root, api) {
  const { shell, state, go } = api;

  if (!state.slug) {
    root.replaceChildren(el('p', { text: 'Choose a project first, on Projects or Monitor.' }));

    return;
  }

  const artifacts = await shell.artifacts.list(state.slug);
  const qa = await readProjectJson(shell, state.slug, 'out/qa.json');
  const index = await readProjectJson(shell, state.slug, 'out/stills/_index.json');
  const failures = failuresOf(qa);
  const panels = [el('section', { attrs: { 'data-part': 'screen-panel' } }, [
    el('h2', { part: 'heading', text: 'Review ' + state.slug }),
    qaStats(qa),
    qa ? el('p', { part: 'body', text: failures.length ? failures.length + ' failed check(s): the frames are below.' : 'Nothing failed.' })
      : el('p', { part: 'body', text: 'No out/qa.json yet: run node scripts/qa-report.mjs videos/' + state.slug }),
  ])];

  if (failures.length) {
    const built = await failureList(shell, state.slug, qa, index);

    panels.push(panel('Failed checks', [built.list, built.view.dialog]));
  }

  panels.push(panel('Artifacts (' + artifacts.length + ')', artifacts.length ? artifactTable(artifacts) : el('p', { part: 'body', text: 'no artifact yet' })));

  // The sheets, as a gallery whose pictures open: a contact sheet is unreadable at card size.
  const candidates = sheetsOf(SHEETS.concat(artifacts.map((artifact) => artifact.path)));
  const view = lightbox({ label: 'Contact sheet', onOpen: go ? () => go('Monitor') : null, action: 'Open Monitor' });
  const gallery = el('ul', { part: 'gallery' });

  for (const relative of candidates) {
    try {
      const src = await shell.projects.asset(repoUrl('videos/' + state.slug + '/' + relative));
      const shot = el('button', { attrs: { type: 'button', 'data-part': 'shot', 'aria-label': 'Open ' + relative } }, [
        el('img', { attrs: { src, alt: relative, loading: 'lazy' } }),
        el('span', { part: 'shot-label', text: relative }),
      ]);

      shot.addEventListener('click', () => view.show(src, relative));
      gallery.append(el('li', {}, [shot]));
    } catch (error) {
      /* a sheet that is not there is not a failure: the artifact list says what exists */
    }
  }

  panels.push(panel('Sheets', candidates.length ? [gallery, view.dialog] : el('p', { part: 'body', text: 'no sheet yet: render stills to make one' })));

  root.replaceChildren(...panels);
}
