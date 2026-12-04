/* The root of the repository is a public URL space: every page at the root is a link a
   student may have saved, so pages stay there. Nothing else may join them.

   A new stylesheet goes to styles/, an image to media/, a note to docs/, a tool to its own
   folder under tools/. The list below is what the root held when the rule was written; it
   is not a target to grow. Taking a file off the root means taking it off this list too.

   Run: node tools/ci/root-guard.mjs
*/
import {readdirSync, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Files that were already at the root and stay there.
export const ALLOWED = new Set([
  // GitHub only reads the licence from the repository root, so this one has to stay here.
  'LICENSE',
  // GitHub only shows a security policy from the root, and robots.txt and ai.txt are fetched
  // from the site root by crawlers. None of these can live in a folder.
  'SECURITY.md',
  'ai.txt',
  '.gitignore',
  '.sonarcloud.properties',
  'AGENTS.md',
  'CLAUDE.md',
  'ECLASS_INVENTORY.json',
  'README.md',
  'robots.txt',
  '_config.yml',
  'account-ui.js',
  'ai-grading-client.js',
  'anatomy-books.json',
  'app-pages-search-1.json',
  'app-pages-search-2.json',
  'app-pages-search-3.json',
  'appwrite-client.js',
  'atla-home-v6.mjs',
  'auth-callback.js',
  'clinical-review.json',
  'cloud-sync.js',
  'eoppep-sos.json',
  'eoppep-source.pdf',
  'extra-exercises-search.json',
  'farmaka-catalog.js',
  'farmaka-search.json',
  'global-tools.js',
  'home-live-widgets.mjs',
  'home-tools.js',
  'home-widgets.js',
  'learning-surface.mjs',
  'manifest.webmanifest',
  'medical-lexicon.json',
  'medical-terms.json',
  'mentor-ecg.js',
  'mentor-library.js',
  'mentor-oral.js',
  'mentor-readonly.js',
  'mentor-study-bridge.mjs',
  'mentor-study-context.mjs',
  'navigation.js',
  'notes-delete.js',
  'notes-panel.js',
  'notes-position.js',
  'notes-store.js',
  'official_questions.json',
  'old_type_written.json',
  'original.pdf',
  'pdf-library.js',
  'progress-v6.mjs',
  'protocols-page.mjs',
  'quick-access.js',
  'radio-widget-loader.js',
  'saek-exams-bank.json',
  'saek-exams-mcq.json',
  'saek-image-audit-2026.json',
  'saek-search-A.json',
  'saek-search-B.json',
  'saek-search-C.json',
  'saek-search-D.json',
  'seminar-tracks.js',
  'shell.js',
  'sidebar-beta.js',
  'spoudi-learning-hubs.mjs',
  'study-addons.mjs',
  'supplementary_exercises.json',
  'sw.js',
  'sync-codec.js',
  'sync-local.js',
  'sync-model.js',
  'theme-apply.js',
  'theme-init.js',
  'updates.js',
  'v6-shell-loader.js',
  'v6-shell.js',
  'version.json',
]);

// Where a new file belongs, by extension.
const HOME = {
  css: 'styles/', pdf: 'media/',
  png: 'media/', jpg: 'media/', jpeg: 'media/', webp: 'media/', svg: 'media/',
  gif: 'media/', avif: 'media/', md: 'docs/',
  js: 'a folder of its own', mjs: 'a folder of its own', json: 'a folder of its own',
};

export function check(root = ROOT) {
  const problems = [];
  for (const name of readdirSync(root)) {
    if (name.startsWith('.')) continue;
    if (statSync(join(root, name)).isDirectory()) continue;
    if (name.endsWith('.html')) continue;            // a page keeps its public URL
    if (ALLOWED.has(name)) continue;
    const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
    problems.push(name + '  →  ' + (HOME[ext] || 'a folder, not the root'));
  }
  return problems;
}

const problems = check();
if (problems.length) {
  console.error('These files may not sit at the root of the repository:');
  for (const p of problems) console.error('  ' + p);
  console.error('');
  console.error('Move each one, or add it to ALLOWED in tools/ci/root-guard.mjs and say why.');
  process.exit(1);
}
console.log('OK · the root holds only pages and the ' + ALLOWED.size + ' files on the list');
