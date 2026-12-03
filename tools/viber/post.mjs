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
     node tools/viber/post.mjs content           # what grew in this commit, counted in the files
     node tools/viber/post.mjs tip --dry-run     # print what would be sent, send nothing
*/
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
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


/** The declared counting rule for one watched file: a list's length, or the length of one key. */
export function countIn(json, how) {
  if (how === 'length') return Array.isArray(json) ? json.length : 0;
  const part = json && json[how];
  return Array.isArray(part) ? part.length : 0;
}

/* The file as it was one commit ago: null when it genuinely did not exist, and undefined when it could
   not be read. The difference decides whether a number may be published. Treating an unreadable file as
   an absent one once announced "Προστέθηκαν 314 ερωτήσεις" for a file that had not changed in months,
   because official_questions.json is over 1 MB and git's output silently blew past the default
   maxBuffer. A count that cannot be proved is not published (AGENTS.md section 10). */
function previous(file) {
  try {
    execFileSync('git', ['cat-file', '-e', `HEAD~1:${file}`], { cwd: ROOT, stdio: 'ignore' });
  } catch {
    return null; // The file is new in this commit, so everything in it is new.
  }
  try {
    return JSON.parse(execFileSync('git', ['show', `HEAD~1:${file}`],
      { encoding: 'utf8', cwd: ROOT, maxBuffer: 256 * 1024 * 1024 }));
  } catch {
    return undefined; // It exists and we could not read it: say nothing about this file.
  }
}

/** One line per watched file that grew, with the number measured in the file, never retyped. */
export function contentText(watch, read = f => JSON.parse(readFileSync(join(ROOT, f), 'utf8')), was = previous) {
  const lines = [];
  for (const item of watch.items || []) {
    let now;
    try { now = countIn(read(item.file), item.count); } catch { continue; }
    const before = was(item.file);
    if (before === undefined) continue; // Unreadable, so no number about it can be trusted.
    const then = before === null ? 0 : countIn(before, item.count);
    if (now <= then) continue;
    const added = now - then;
    lines.push(`${added === 1 ? 'Προστέθηκε' : 'Προστέθηκαν'} ${added} ${added === 1 ? item.one : item.many}` +
      `, σύνολο ${now}.${item.href ? ' ' + item.href : ''}`);
  }
  if (!lines.length) return '';
  const nl = String.fromCharCode(10);
  return `Νέο στο ΕΚΑΒ Σπουδή${nl}${nl}${lines.join(nl)}`.slice(0, TEXT_LIMIT);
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
  if (mode !== 'update' && mode !== 'tip' && mode !== 'content') {
    console.error('Usage: node tools/viber/post.mjs <update|tip|content> [--dry-run]');
    process.exit(2);
  }

  const file = f => JSON.parse(readFileSync(join(ROOT, ...f.split('/')), 'utf8'));
  const text =
    mode === 'update' ? updateText(file('version.json'))
    : mode === 'content' ? contentText(file('tools/viber/content-watch.json'))
    : tipText(file('tools/viber/tips.json'));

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
