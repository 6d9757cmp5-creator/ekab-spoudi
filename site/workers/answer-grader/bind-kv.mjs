// Deploy helper: makes sure the shared grade memory (Workers KV "ekab-grade-memory") exists and binds it as
// GRADES in wrangler.jsonc for this deploy. Without KV rights the Worker still deploys and grades, without memory.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const TITLE = 'ekab-grade-memory';
let lastError = '';
const wrangler = args => { try { return execSync(`npx --yes wrangler@4.20.0 ${args}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { lastError = String(e.stderr || e.message).split('\n').find(l => /error|auth|permission|10000/i.test(l)) || ''; throw e; } };
const find = () => {
  try { return (JSON.parse(wrangler('kv namespace list')).find(n => n.title === TITLE) || {}).id || ''; } catch { return ''; }
};

// Already bound in wrangler.jsonc: nothing to look up. Listing namespaces needs a wider token
// permission than using one, so a lookup here only produced a false "not available" warning.
const bound = readFileSync(new URL('./wrangler.jsonc', import.meta.url), 'utf8').match(/"binding":\s*"GRADES",\s*"id":\s*"([0-9a-f]{32})"/);
if (bound) {
  console.log('Grade memory bound (KV namespace set in wrangler.jsonc).');
  process.exit(0);
}

let id = find();
if (!id) { try { wrangler(`kv namespace create ${TITLE}`); } catch {} id = find(); }
if (!id) {
  console.log('::warning::KV namespace not available. Grading works without shared memory. Reason: ' + lastError.replace(/[A-Za-z0-9_-]{30,}/g, '…').slice(0, 200));
  process.exit(0);
}
const file = new URL('./wrangler.jsonc', import.meta.url);
let text = readFileSync(file, 'utf8');
if (!text.includes('"kv_namespaces"')) {
  text = text.replace('"ai": { "binding": "AI" },', `"ai": { "binding": "AI" },\n  "kv_namespaces": [{ "binding": "GRADES", "id": "${id}" }],`);
  writeFileSync(file, text);
}
console.log('Grade memory bound (KV namespace ready).');
