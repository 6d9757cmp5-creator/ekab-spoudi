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
  'activity-time.js',
  'ai-grading-client.js',
  'ai-grading-config.js',
  'anatomy-books.json',
  'app-pages-search-1.json',
  'app-pages-search-2.json',
  'app-pages-search-3.json',
  'app.js',
  'appwrite-client.js',
  'arrow-navigation.js',
  'atla-home-v6.mjs',
  'auth-callback.js',
  'classroom-images.js',
  'clinical-review.json',
  'cloud-sync.js',
  'contacts-nearby-aed.js',
  'educational-animation-engine.js',
  'educational-animation-sources.js',
  'ekab-first-run.js',
  'eoppep-hub.js',
  'eoppep-sos.json',
  'eoppep-source.pdf',
  'experience-v4.mjs',
  'extra-exercises-search.json',
  'farmaka-adaptive-bank.js',
  'farmaka-cases.js',
  'farmaka-catalog.js',
  'farmaka-clinical-2026.js',
  'farmaka-search.json',
  'farmaka-ui.js',
  'global-tools.js',
  'home-activity.mjs',
  'home-live-widgets.mjs',
  'home-motion.js',
  'home-progress-panel.js',
  'home-tools.js',
  'home-widgets.js',
  'learning-context.js',
  'learning-surface.mjs',
  'manifest.webmanifest',
  'medical-lexicon.json',
  'medical-terms.json',
  'mentor-adaptive.js',
  'mentor-ecg.js',
  'mentor-library.js',
  'mentor-oral.js',
  'mentor-personal-v1.js',
  'mentor-readonly.js',
  'mentor-study-bridge.mjs',
  'mentor-study-context.mjs',
  'navigation.js',
  'notes-delete.js',
  'notes-panel.js',
  'notes-position.js',
  'notes-store.js',
  'oauth-return.js',
  'official_questions.json',
  'old_type_written.js',
  'old_type_written.json',
  'original.pdf',
  'pdf-library.js',
  'practical-exam.js',
  'practice-additional.js',
  'profession-acts.js',
  'progress-v6.mjs',
  'progress.js',
  'protocols-data.mjs',
  'protocols-page.mjs',
  'quick-access.js',
  'radio-channels.js',
  'radio-config.js',
  'radio-widget-loader.js',
  'radio.js',
  'reader.js',
  'saek-course-series.js',
  'saek-exam-engine.js',
  'saek-exams-bank.json',
  'saek-exams-mcq.json',
  'saek-exams.js',
  'saek-hub.js',
  'saek-image-audit-2026.json',
  'saek-images.js',
  'saek-learning-maps.js',
  'saek-physiology-maps.js',
  'saek-reader-safe.js',
  'saek-reviewed-image-ui.js',
  'saek-search-A.json',
  'saek-search-B.json',
  'saek-search-C.json',
  'saek-search-D.json',
  'saek-video-player.js',
  'saek-videos-page.js',
  'saek-videos.js',
  'saek-visual-ui.js',
  'seminar-prep.js',
  'seminar-sync.js',
  'seminar-tracks.js',
  'settings-form.js',
  'shell.js',
  'shift-presence.js',
  'sidebar-beta.js',
  'sources-ui.js',
  'spoudi-learning-hubs.mjs',
  'study-addons.mjs',
  'study-map-tabs.js',
  'study-resume.js',
  'study-scheduler.js',
  'supplementary-practice.js',
  'supplementary_exercises.json',
  'sw.js',
  'sync-codec.js',
  'sync-local.js',
  'sync-model.js',
  'theme-apply.js',
  'theme-init.js',
  'ui-guide.js',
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
