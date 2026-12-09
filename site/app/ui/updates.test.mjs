import { existsSync, readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = new URL('./updates.js', import.meta.url);
const published = new URL('../../updates.js', import.meta.url);
const script = readFileSync(existsSync(source) ? source : published, 'utf8');

function loadAssets(page, scriptSrc, baseURI = page) {
  const elements = [];
  const handlers = new Map();
  const append = element => elements.push(element);
  const document = {
    currentScript: scriptSrc ? { src: scriptSrc } : null,
    baseURI,
    readyState: 'loading',
    addEventListener(name, callback) {
      handlers.set(name, [...(handlers.get(name) || []), callback]);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    createElement: tag => ({ tag, dataset: {} }),
    head: { append, appendChild: append },
    body: { append },
    scripts: []
  };
  runInNewContext(script, { URL, location: new URL(page), document, window: {} });
  return { elements, handlers, document };
}

test('published entry loads the same assets under the Pages subdirectory', () => {
  const base = 'https://example.test/ekab-spoudi/';
  const { elements } = loadAssets(base + 'index.html', base + 'updates.js?v=3');
  assert.deepEqual(elements.filter(e => e.tag === 'script').map(e => e.src), [
    base + 'global-tools.js?v=20261208-2',
    base + 'notes-panel.js?v=27.1.128',
    base + 'app/progress/activity-time.js?v=27.1.105',
    base + 'app/progress/progress.js?v=27.1.83',
    base + 'app/home/ekab-first-run.js',
    base + 'navigation.js?v=20261208-2',
    base + 'app/media/classroom-images.js?v=2'
  ]);
});

test('course loader keeps the app root even when the document base differs', () => {
  const base = 'https://example.test/ekab-spoudi/';
  const { elements, handlers, document } = loadAssets(
    base + 'saek-course-01.html', base + 'app/ui/updates.js', base + 'nested/'
  );
  document.currentScript = null;
  handlers.get('DOMContentLoaded').at(-1)();
  const config = elements.find(e => e.dataset.saekSeriesAuto === 'config');
  config.onload();
  assert.equal(config.src, base + 'app/exams/saek-videos.js?v=27.1.90');
  assert.equal(elements.at(-1).src, base + 'app/exams/saek-course-series.js?v=27.1.90');
});

test('an entry outside the page origin cannot configure the asset loaders', () => {
  const { elements } = loadAssets('https://example.test/index.html', 'https://assets.example.test/updates.js');
  assert.deepEqual(elements, []);
});

test('a same-origin local preview works without a repository path prefix', () => {
  const { elements } = loadAssets('http://127.0.0.1:8799/index.html', 'http://127.0.0.1:8799/updates.js');
  assert.equal(elements.find(e => e.dataset.ekabGlobalTools === '').href, 'http://127.0.0.1:8799/styles/global-tools.css?v=27.1.130');
});
