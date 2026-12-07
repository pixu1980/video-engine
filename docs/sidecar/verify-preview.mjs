/**
 * Independent check of WS3-T4 (theme preview page). Not part of the repo test suite: the sidecar
 * runs it and reports the output, because the claim "a preview page renders one sample frame per
 * theme" was asserted in the other chat without a test of its own.
 *
 * Serves the project over http (the runtime fetches theme JSON), loads engine/themes/preview.html,
 * waits for `window.__preview`, and records the result plus a screenshot in docs/sidecar/artifacts/.
 *
 *   node docs/sidecar/verify-preview.mjs
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const ARTIFACTS = path.join(HERE, 'artifacts');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.css': 'text/css; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://x').pathname;
  const file = path.join(ROOT, pathname.replace(/^\/+/, ''));
  if (!path.resolve(file).startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end('404');
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(String(error)));

await page.goto(`${base}/engine/themes/preview.html`, { waitUntil: 'load' });
await page.waitForFunction(() => Boolean(window.__preview), null, { timeout: 30_000 });
const result = await page.evaluate(() => ({
  preview: window.__preview,
  figures: document.querySelectorAll('#grid figure').length,
  captions: [...document.querySelectorAll('#grid figcaption')].map((node) => node.textContent),
  status: document.getElementById('status').textContent,
  statusState: document.getElementById('status').dataset.state ?? null,
  canvasesDrawn: [...document.querySelectorAll('#grid canvas')].every((canvas) => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < data.length; i += 4000) if (data[i] !== 0) return true;
    return false;
  }),
}));

fs.mkdirSync(ARTIFACTS, { recursive: true });
await page.screenshot({ path: path.join(ARTIFACTS, 'preview-themes.png'), fullPage: true });
await browser.close();
server.close();

const report = { url: `${base}/engine/themes/preview.html`, consoleErrors, ...result };
fs.writeFileSync(path.join(ARTIFACTS, 'preview-themes.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
