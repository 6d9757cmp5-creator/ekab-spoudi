/** Source of truth for relocated site assets with established public root URLs.
 *
 * The keys are immutable public paths, not source naming precedents. The
 * values name the only source copy of each file. Materialization must publish
 * it at its original path and must not expose a NEW source path.
 */
import { existsSync } from 'node:fs';

export const PUBLIC_ASSET_SOURCE = Object.freeze({
  "account-ui.js": "app/account/account-ui.js",
  "ai-grading-client.js": "app/grading/ai-grading-client.js",
  "ai.txt": "content/policies/text-and-data-mining.txt",
  "anatomy-books.json": "content/library/anatomy-books.json",
  "app-pages-search-1.json": "content/search/pages-index-1.json",
  "app-pages-search-2.json": "content/search/pages-index-2.json",
  "app-pages-search-3.json": "content/search/pages-index-3.json",
  "appwrite-client.js": "app/account/appwrite-client.js",
  "auth-callback.js": "app/account/auth-callback.js",
  "cloud-sync.js": "services/sync/cloud-sync.js",
  "eoppep-sos.json": "content/eoppep/priority-questions.json",
  "eoppep-source.pdf": "content/eoppep/source-questions.pdf",
  "extra-exercises-search.json": "content/search/extra-exercises-index.json",
  "farmaka-catalog.js": "tools/pharmacology/farmaka-catalog.js",
  "farmaka-search.json": "content/search/pharmacology-index.json",
  "global-tools.js": "app/tools/global-tools.js",
  "learning-surface.mjs": "app/study/learning-surface.mjs",
  "manifest.webmanifest": "app/ui/manifest.webmanifest",
  "medical-lexicon.json": "content/glossary/medical-lexicon.json",
  "mentor-oral.js": "app/mentor/mentor-oral.js",
  "mentor-study-bridge.mjs": "app/mentor/mentor-study-bridge.mjs",
  "mentor-study-context.mjs": "app/mentor/mentor-study-context.mjs",
  "navigation.js": "app/ui/navigation.js",
  "notes-delete.js": "services/notes/compatibility/notes-delete.js",
  "notes-panel.js": "services/notes/notes-panel.js",
  "notes-position.js": "services/notes/compatibility/notes-position.js",
  "notes-store.js": "services/notes/compatibility/notes-store.js",
  "original.pdf": "content/saek/first-semester-study-guide.pdf",
  "pdf-library.js": "app/media/pdf-library.js",
  "quick-access.js": "app/ui/quick-access.js",
  "robots.txt": "content/policies/robots.txt",
  "telegram-callback.js": "app/account/telegram-callback.js",
  "telegram-miniapp.mjs": "app/ui/telegram-miniapp.mjs",
  "saek-exams-bank.json": "content/saek/exam-bank.json",
  "saek-search-A.json": "content/search/saek-semester-a-index.json",
  "saek-search-B.json": "content/search/saek-semester-b-index.json",
  "saek-search-C.json": "content/search/saek-semester-c-index.json",
  "saek-search-D.json": "content/search/saek-semester-d-index.json",
  "seminar-tracks.js": "app/seminars/seminar-tracks.js",
  "shell.js": "app/ui/shell.js",
  "sidebar-beta.js": "app/ui/sidebar.js",
  "study-addons.mjs": "app/study/study-addons.mjs",
  "supplementary_exercises.json": "content/saek/supplementary-exercises.json",
  "sw.js": "workers/offline/service-worker.js",
  "sync-codec.js": "services/sync/compatibility/sync-codec.js",
  "sync-local.js": "services/sync/compatibility/sync-local.js",
  "sync-model.js": "services/sync/compatibility/sync-model.js",
  "theme-apply.js": "app/ui/theme-apply.js",
  "theme-init.js": "app/ui/theme-init.js",
  "updates.js": "app/ui/updates.js",
  "v6-shell-loader.js": "app/ui/shell-compatibility-loader.js",
  "v6-shell.js": "app/ui/shell-compatibility.js"
});

// Both catalog URLs already existed with identical bytes. Keep the tool's
// original path and add its historical root URL from the same source file.
const ALSO_PUBLIC_AT_SOURCE = new Set(['tools/pharmacology/farmaka-catalog.js']);

export function readAssetRoutes() {
  const sources = new Set();
  return Object.entries(PUBLIC_ASSET_SOURCE).map(([publicPath, source]) => {
    if (!/^[a-z0-9][a-zA-Z0-9_.-]*$/.test(publicPath) ||
        !/^(?:app|content|services|tools|workers)\/(?:[a-z0-9][a-z0-9-]*\/)+[a-z0-9][a-z0-9.-]*$/.test(source)) {
      throw Error('Invalid public asset route: ' + publicPath + ' -> ' + source);
    }
    if (sources.has(source)) throw Error('Multiple public paths for asset source: ' + source);
    sources.add(source);
    return { publicPath, source, keepSourcePath: ALSO_PUBLIC_AT_SOURCE.has(source) };
  });
}

/** Resolve a known pathname for a source-side maintenance script or a preview test.
 * Refuse to re-create a historical root copy from a generator in the source checkout.
 */
export function assetInputUrl(siteRoot, publicPath) {
  const relativePath = existsSync(new URL('pages/source/', siteRoot)) &&
    Object.hasOwn(PUBLIC_ASSET_SOURCE, publicPath) ? PUBLIC_ASSET_SOURCE[publicPath] : publicPath;
  return new URL(relativePath, siteRoot);
}
