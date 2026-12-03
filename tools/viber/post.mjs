/* Posts to the ΕΚΑΒ Σπουδή Viber Channel: either the newest release note, or the tip of the week.

   Two deliberate limits, both from AGENTS.md:
   - Nothing here writes educational content. The release note is read from version.json and the tip
     is read from tips.json, which is written and reviewed by hand (section 4). A generated tip would
     publish unaudited medical text, so there is no generation step and there never should be.
   - Every number that goes out is read from the data at the moment of sending, not retyped
     (section 10).

   The Channel token lives only in the environment as VIBER_CHANNEL_TOKEN. Without it this exits 0 and
   posts nothing, the same way the Worker answers 503 instead of failing when a key is missing.

   Run:
     node tools/viber/post.mjs update            # the newest entry of version.json notes
     node tools/viber/post.mjs tip               # the tip whose turn it is this ISO week
     node tools/viber/post.mjs tip --dry-run     # print what would be sent, send nothing
*/
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const API = 'https://chatapi.viber.com/pa';
const SITE = 'https://6d9757cmp5-creator.github.io/ekab-spoudi/';
const TEXT_LIMIT = 7000; // Viber's documented maximum for a text post.

/** The ISO week number, so the tip rotates once a week without storing any state. */
export function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - start) / 86400000 + 1) / 7);
}

/** The last numbered entry of version.json notes is the newest one. */
export function newestNote(json) {
  const lines = String(json.notes || '')
    .split(/\\n|\n/)
    .map(l => l.trim())
    .filter(Boolean);
  return lines.length ? lines[lines.length - 1] : '';
}

export function updateText(json) {
  const note = newestNote(json);
  if (!note) return '';
  return `ΕΚΑΒ Σπουδή ${json.version}\n\n${note}\n\n${SITE}`.slice(0, TEXT_LIMIT);
}

export function tipText(tips, week = isoWeek()) {
  if (!Array.isArray(tips) || !tips.length) return '';
  const tip = tips[week % tips.length];
  const source = tip.source ? `\n\nΠηγή: ${tip.source}` : '';
  return `${tip.title}\n\n${tip.text}${source}\n\n${SITE}`.slice(0, TEXT_LIMIT);
}

async function call(path, body) {
  const r = await fetch(`${API}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const out = await r.json().catch(() => ({}));
  if (out.status !== 0) {
    throw new Error(`${path} answered status ${out.status}: ${out.status_message || 'no message'}`);
  }
  return out;
}

/** Viber accepts a post only from a super admin's own user id, so it is read rather than stored. */
async function superAdminId(token) {
  const info = await call('get_account_info', { auth_token: token });
  const admin = (info.members || []).find(m => m.role === 'superadmin');
  if (!admin) throw new Error('get_account_info returned no member with role superadmin');
  return admin.id;
}

async function main() {
  const [mode] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const dryRun = process.argv.includes('--dry-run');
  if (mode !== 'update' && mode !== 'tip') {
    console.error('Usage: node tools/viber/post.mjs <update|tip> [--dry-run]');
    process.exit(2);
  }

  const text =
    mode === 'update'
      ? updateText(JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8')))
      : tipText(JSON.parse(readFileSync(join(ROOT, 'tools', 'viber', 'tips.json'), 'utf8')));

  if (!text) {
    console.log(`${mode}: nothing to say, posted nothing`);
    return;
  }
  if (dryRun) {
    console.log(`--- ${mode}, ${text.length} characters, not sent ---\n${text}`);
    return;
  }

  const token = process.env.VIBER_CHANNEL_TOKEN;
  if (!token) {
    console.log('VIBER_CHANNEL_TOKEN is not set, posted nothing');
    return;
  }

  const from = await superAdminId(token);
  await call('post', { auth_token: token, from, type: 'text', text });
  console.log(`${mode}: posted ${text.length} characters to the Channel`);
}

if (process.argv[1] && process.argv[1].endsWith('post.mjs')) {
  main().catch(e => {
    console.error(String(e.message || e));
    process.exit(1);
  });
}
