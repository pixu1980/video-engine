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
import { el, panel, repoUrl } from './shared.js';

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

/** Mount the review screen into `root`. Returns an unsubscribe when the screen listens. */
export async function mount(root, api) {
  const { shell, state } = api;

  if (!state.slug) {
    root.replaceChildren(el('p', { text: 'Choose a project first.' }));

    return;
  }

  const artifacts = await shell.artifacts.list(state.slug);
  const qa = await readProjectJson(shell, state.slug, 'out/qa.json');
  const index = await readProjectJson(shell, state.slug, 'out/stills/_index.json');
  const list = el('ul', { part: 'artifact-list' });

  for (const artifact of artifacts) {
    list.append(el('li', { text: artifact.path + ' · ' + artifact.stage + ' · ' + artifact.bytes + ' bytes' }));
  }

  const figures = el('div', { part: 'thumbs' });
  const candidates = sheetsOf(SHEETS.concat(artifacts.map((artifact) => artifact.path)));

  for (const relative of candidates) {
    try {
      const src = await shell.projects.asset(repoUrl('videos/' + state.slug + '/' + relative));
      const image = el('img', { attrs: { src, alt: relative, loading: 'lazy' } });

      figures.append(el('figure', {}, [image, el('figcaption', { text: relative })]));
    } catch (error) {
      /* a sheet that is not there is not a failure: the artifact list says what exists */
    }
  }

  const failures = failuresOf(qa);
  const qaList = el('ul', { part: 'qa-failures' });

  for (const check of failures) {
    const row = el('li', {}, [el('span', { text: failureLine(check) })]);
    const file = frameFor(index, check.scene);

    if (file) {
      try {
        const src = await shell.projects.asset(repoUrl('videos/' + state.slug + '/out/stills/' + file));
        const thumb = el('img', { attrs: { src, alt: 'frame for ' + check.scene, loading: 'lazy' } });

        row.append(thumb, el('span', { text: ' ' + file }));
      } catch (error) {
        /* the frame is named but unreadable: the text line already says which scene failed */
      }
    }

    qaList.append(row);
  }

  const summary = qa
    ? 'pass ' + qa.summary.pass + ' · fail ' + qa.summary.fail + ' · skip ' + qa.summary.skip
    : 'no out/qa.json yet: run node scripts/qa-report.mjs videos/' + state.slug;

  root.replaceChildren(
    panel('QA ' + (qa ? '(' + summary + ')' : ''), qa ? (failures.length ? qaList : el('p', { text: 'Nothing failed.' })) : el('p', { text: summary })),
    panel('Artifacts (' + artifacts.length + ')', artifacts.length ? list : el('p', { text: 'no artifact yet' })),
    panel('Sheets', figures),
  );
}
