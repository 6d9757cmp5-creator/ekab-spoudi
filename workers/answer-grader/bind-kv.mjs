// Deploy helper: makes sure the shared grade memory (Workers KV "ekab-grade-memory") exists and binds it as
// GRADES in wrangler.jsonc for this deploy. Without KV rights the Worker still deploys and grades, without memory.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const TITLE = 'ekab-grade-memory';
const wrangler = args => execSync(`npx --yes wrangler@4.20.0 ${args}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const find = () => {
  try { return (JSON.parse(wrangler('kv namespace list')).find(n => n.title === TITLE) || {}).id || ''; } catch { return ''; }
};

let id = find();
if (!id) { try { wrangler(`kv namespace create ${TITLE}`); } catch {} id = find(); }
if (!id) {
  console.log('::warning::KV namespace not available (token permission?). Grading works without shared memory.');
  process.exit(0);
}
const file = new URL('./wrangler.jsonc', import.meta.url);
let text = readFileSync(file, 'utf8');
if (!text.includes('"kv_namespaces"')) {
  text = text.replace('"ai": { "binding": "AI" },', `"ai": { "binding": "AI" },\n  "kv_namespaces": [{ "binding": "GRADES", "id": "${id}" }],`);
  writeFileSync(file, text);
}
console.log('Grade memory bound (KV namespace ready).');
