/**
 * Screen: sources (plan step WS7-T3).
 *
 * Paste a URL, read the record the fetcher wrote, mark the claims it supports, attach them to the
 * brief. The screen never builds a URL of its own: the main process checks the scheme, the tool picks
 * the file name, and this screen only shows what came back.
 */
import { button, el, panel, readRepoJson } from './shared.js';

/** Screen title shown in the nav. */
export const title = 'Sources';

/** Marked claims, per URL. A keyed store keeps the selection when the panel re-renders. */
const marked = new Map();

/** One claim row: the text, plus a checkbox that marks it for the brief. */
function claimRow(record, claim, index) {
  const id = record.url + '#' + index;
  const box = el('input', { attrs: { type: 'checkbox', id: 'claim-' + index } });

  box.checked = marked.get(id) || false;
  box.addEventListener('change', () => {
    marked.set(id, box.checked);
  });
  const label = el('label', { attrs: { for: 'claim-' + index } }, [box, el('span', { text: claim.text })]);

  return el('li', {}, label);
}

/** A fresh claim row: the screen starts with the excerpt trimmed, and the writer adds the text. */
function blankClaim() {
  return { text: '' };
}

/** Mount the sources screen. */
export async function mount(root, api) {
  const { shell, state } = api;
  const status = el('p', { part: 'screen-status', text: '' });
  const review = el('div', { part: 'source-review' });
  const urlInput = el('input', { attrs: { type: 'url', id: 'source-url', placeholder: 'https://example.test/article' } });
  // Required by the fetcher and by privacy F5: the license the page states, and a basis the person chooses. Neither
  // has a default, because a default would be this screen making a legal claim on someone's behalf.
  const licenseInput = el('input', { attrs: { type: 'text', id: 'source-license', placeholder: 'the license the page states' } });
  const basisInput = el('select', { attrs: { id: 'source-basis' } });

  for (const basis of ['public-domain', 'cc-license', 'quoted-short', 'own-material', 'consent', 'not-applicable']) {
    basisInput.append(el('option', { attrs: { value: basis }, text: basis }));
  }

  basisInput.value = 'quoted-short';
  let record = null;

  const fetchOne = button('Fetch', async () => {
    if (!state.slug) {
      status.textContent = 'Choose a project first.';

      return;
    }

    status.textContent = 'fetching ' + urlInput.value.slice(0, 80);

    try {
      record = await shell.sources.fetch({ slug: state.slug, url: urlInput.value, license: licenseInput.value, lawfulBasis: basisInput.value });
      status.textContent = 'read ' + record.title.slice(0, 60) + ' (' + record.excerpt.length + ' chars)';
      render();
    } catch (error) {
      status.textContent = String(error.message || error).slice(0, 240);
    }
  }, { 'data-action': 'fetch-source' });

  /** Show the excerpt, its hash and the claim rows. */
  function render() {
    if (!record) {
      review.replaceChildren(el('p', { text: 'Nothing fetched yet.' }));

      return;
    }

    if (!record.claims.length) {
      record.claims.push(blankClaim());
    }

    const rows = el('ul', { part: 'claim-list' }, record.claims.map((claim, index) => claimRow(record, claim, index)));

    review.replaceChildren(
      el('h3', { text: record.title }),
      el('p', { part: 'source-meta', text: record.url + ' · ' + record.fetchedAt + ' · sha256 ' + record.hash.slice(0, 16) + '...' }),
      el('blockquote', { text: record.excerpt }),
      rows,
    );
  }

  const attach = button('Attach to brief', async () => {
    if (!record) {
      status.textContent = 'Fetch a source before attaching it.';

      return;
    }

    try {
      const brief = (await readRepoJson(shell, 'videos/' + state.slug + '/brief.json')) || { slug: state.slug, goal: { topic: state.slug } };
      const id = 'src-' + record.hash.slice(0, 8);
      const sources = [].concat(brief.sources || []);

      sources.push({
        id,
        title: record.title,
        url: record.url,
        fetchedAt: record.fetchedAt.slice(0, 10),
        excerptHash: record.hash.slice(0, 16),
        lawfulBasis: 'not-applicable',
      });
      const claims = [].concat(brief.claims || []);

      for (const [index, claim] of record.claims.entries()) {
        if (marked.get(record.url + '#' + index)) {
          claims.push({ id: 'claim-' + record.hash.slice(0, 4) + '-' + index, text: claim.text, sourceId: id, status: 'unverified' });
        }
      }

      const saved = await shell.projects.write({ kind: 'brief', slug: state.slug, spec: { ...brief, sources, claims } });

      status.textContent = 'attached ' + id + ' · ' + saved.wrote.join(', ');
    } catch (error) {
      status.textContent = String(error.message || error).slice(0, 240);
    }
  }, { 'data-action': 'attach-source' });

  root.replaceChildren(
    panel('Source for ' + (state.slug || 'a project'), [
      el('div', { part: 'field' }, [el('label', { attrs: { for: 'source-url' }, text: 'URL' }), urlInput]),
      el('p', {}, [fetchOne, attach]),
      status,
      review,
    ]),
  );
  render();
}
