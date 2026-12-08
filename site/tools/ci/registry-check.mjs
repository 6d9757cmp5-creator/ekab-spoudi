/* services/registry.json is the authority on who owns what (PROJECT_STANDARDS.md section 6). It is written by
   hand, so a file move or a deletion elsewhere silently turns an entry into a lie: on 2026-12-03 it
   still pointed at mentor-vitals.css after that file moved to styles/, and at tools/mentor-os after
   that folder was deleted. Nothing noticed.

   This check fails when an owner folder or a listed implementation file does not exist. An entry
   whose thing is gone is marked status "retired" with owner null and a description saying why,
   rather than left pointing at nothing.

   Run: node tools/ci/registry-check.mjs
*/
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve, sep } from 'node:path';

import { assetInputUrl } from './asset-layout.mjs';
import { PAGE_SOURCE, readPageRoutes } from './page-layout.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILE = join(ROOT, 'services', 'registry.json');

export function check(file = FILE, root = ROOT) {
  const problems = [];
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return ['services/registry.json is not valid JSON: ' + e.message];
  }
  if (!Array.isArray(data.entries)) return ['services/registry.json has no entries array'];

  const seen = new Set();
  const rootUrl = pathToFileURL(resolve(root) + sep);
  const pages = new Set(existsSync(join(root, PAGE_SOURCE)) ? readPageRoutes(root).map(r => r.publicPath) : []);
  for (const e of data.entries) {
    const id = e.id || '(entry with no id)';
    if (seen.has(id)) problems.push(id + ' appears twice');
    seen.add(id);
    if (e.status === 'retired') {
      if (e.owner) problems.push(id + ' is retired but still names an owner: ' + e.owner);
      if (!e.description) problems.push(id + ' is retired without a description saying why');
    } else if (!e.owner) {
      problems.push(id + ' has no owner and is not marked retired');
    } else if (!existsSync(join(root, e.owner))) {
      problems.push(id + ' owner does not exist: ' + e.owner);
    }
    for (const impl of e.implementation || []) {
      const target = assetInputUrl(rootUrl, impl);
      if (!pages.has(impl) && !existsSync(target)) problems.push(id + ' implementation does not exist: ' + impl);
    }
  }
  return problems;
}

const problems = check();
if (problems.length) {
  console.error('services/registry.json does not match the repository:');
  for (const p of problems) console.error('  ' + p);
  console.error('');
  console.error('Fix the path, or mark the entry status "retired" with owner null and a reason.');
  process.exit(1);
}
const data = JSON.parse(readFileSync(FILE, 'utf8'));
console.log('OK · every one of the ' + data.entries.length + ' registry entries points at something that exists');
