/** Source organization for static pages. Public page names are independent of their source folder. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const PAGE_SOURCE = 'pages/source';
const GROUPS = new Set(['home', 'study', 'saek', 'practice', 'mentor', 'tools', 'account', 'project']);
const LEGACY_PUBLIC_PATH = Object.freeze({
  "home/home-compatibility.html": "index-v6.html",
  "account/progress.html": "progress-v6.html",
  "study/study-map.html": "study_map.html",
  "practice/exam-focus.html": "exam_focus.html",
  "practice/practical-exam.html": "practical_exam.html",
  "practice/written-exam-compatibility.html": "written_exam.html",
  "practice/supplementary-practice-compatibility.html": "supplementary_practice.html",
  "study/chapter-compatibility.html": "chapter.html",
  "mentor/retired-live-view.html": "mentor-live.html"
});
const META = /^---\nlayout: null\npermalink: \/([a-z0-9][a-z0-9_-]*\.html)\n---\n/;

export function readPageRoutes(root) {
  const parent = join(root, PAGE_SOURCE);
  if (!existsSync(parent)) return [];
  const paths = new Set();
  const routes = [];
  for (const group of readdirSync(parent, { withFileTypes: true })) {
    if (!group.isDirectory() || !GROUPS.has(group.name)) throw Error('Invalid source page group: ' + group.name);
    for (const file of readdirSync(join(parent, group.name), { withFileTypes: true })) {
      const source = `${PAGE_SOURCE}/${group.name}/${file.name}`;
      if (!file.isFile()) throw Error('Only regular HTML files are allowed here: ' + source);
      const raw = readFileSync(join(root, source));
      const match = META.exec(raw.subarray(0, 256).toString('utf8'));
      const publicPath = LEGACY_PUBLIC_PATH[group.name + '/' + file.name] ?? file.name;
      if (!match || match[1] !== publicPath) throw Error('A page must keep its exact public filename in permalink: ' + source);
      if (paths.has(publicPath) || existsSync(join(root, publicPath))) throw Error('Duplicate public page: ' + file.name);
      const bytes = raw.subarray(match[0].length);
      // GitHub Pages runs Jekyll; the body of these pages must not depend on Liquid evaluation.
      if (/\{[{%]/.test(bytes.toString('utf8'))) throw Error('Unexpected Liquid markup: ' + source);
      paths.add(publicPath);
      routes.push({ publicPath, source, bytes });
    }
  }
  if (!paths.has('index.html')) throw Error('No public homepage in the source page groups');
  return routes.sort((a, b) => a.publicPath.localeCompare(b.publicPath));
}
