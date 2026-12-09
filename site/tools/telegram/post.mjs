/* Posts to the ΕΚΑΒ Σπουδή Telegram channel.

   What goes where:
   - release  A new hand-written "announce" in version.json becomes a channel post, and its copy in the
              linked discussion group is pinned there. New lines of "notes" without a new announce go as
              a comment under that pinned announcement, never as a post of their own.
   - content  A watched content file grew: one channel post with the number measured in the file.
   - tip      Monday: the tip of the week from tips.json.
   - quiz     Every day: one quiz question from the ΣΑΕΚ self-check bank, with the chapter to read.
   - check    Says what the setup still lacks: token, channel, discussion group, admin rights.

   Two deliberate limits (PROJECT_STANDARDS.md, sections 4 and 10):
   - Nothing here writes educational content. Tips are written and reviewed by hand, quiz questions come
     from the existing ΣΑΕΚ bank that the app already uses, the notes and announce are written by hand.
   - Every number that goes out is counted in the data at the moment of sending, never retyped.

   The token lives only in the environment, TELEGRAM_BOT_TOKEN, with the channel in TELEGRAM_CHANNEL
   (for example @ekab_spoudi). Without them this exits 0 and posts nothing.

   Run:
     node tools/telegram/post.mjs release --dry-run
     node tools/telegram/post.mjs quiz --dry-run
     node tools/telegram/post.mjs check
*/
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { trustedExecutable } from '../ci/trusted-executables.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE = 'https://6d9757cmp5-creator.github.io/ekab-spoudi/';
export const LIMITS = Object.freeze({ text: 4096, question: 300, option: 100, explanation: 200 });

/** The ISO week number, so the tip rotates once a week without storing any state. */
export function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - start) / 86400000 + 1) / 7);
}

/** Days since 1970 in UTC, so the quiz moves on once a day without storing any state. */
export const dayNumber = (date = new Date()) => Math.floor(date.getTime() / 86400000);

const noteLines = j => String((j && j.notes) || '').split(/\\n|\n/).map(l => l.trim()).filter(Boolean);

/* A big change reaches the channel only when a person wrote it in "announce". It goes out once, on the
   push that changes it, so a version bump alone never repeats it. */
export function announceText(now, before) {
  const text = String((now && now.announce) || '').trim();
  if (!text) return '';
  if (before && String(before.announce || '').trim() === text) return '';
  return `Νέο στο ΕΚΑΒ Σπουδή\n\n${text}`.slice(0, LIMITS.text);
}

/* The small changes of one push: the notes lines that are new, without the version number and cut to
   their first sentence, so the comment reads like a list and not like a changelog. */
export function changesText(now, before) {
  if (!before) return '';
  const old = new Set(noteLines(before));
  const lines = noteLines(now)
    .filter(l => !old.has(l))
    .map(l => l.replace(/^\d+(\.\d+)+\s*[—–-]\s*/, ''))
    .map(l => { const m = l.match(/^.*?[.;·](?=\s|$)/); return (m ? m[0] : l).replace(/[.;·]$/, '').trim(); })
    .filter(Boolean);
  if (!lines.length) return '';
  return `Μικρές αλλαγές:\n${lines.map(l => `- ${l}`).join('\n')}`.slice(0, LIMITS.text);
}

export function tipText(tips, week = isoWeek()) {
  if (!Array.isArray(tips) || !tips.length) return '';
  const tip = tips[week % tips.length];
  const source = tip.source ? `\n\nΠηγή: ${tip.source}` : '';
  return `${tip.title}\n\n${tip.text}${source}`.slice(0, LIMITS.text);
}

/* The quiz pool: ΣΑΕΚ self-checks whose answer and three wrong options fit Telegram's limits. A question
   that does not fit is left out, never shortened, because a cut medical sentence can change its meaning. */
export function quizPool(bank, mcq) {
  return (bank.items || [])
    .filter(i => Array.isArray(mcq[i.id]) && mcq[i.id].length >= 2)
    .filter(i => i.question.length <= LIMITS.question && i.answer.length <= LIMITS.option)
    .filter(i => mcq[i.id].every(o => o.length <= LIMITS.option))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** One question per day, its options in an order that changes with the day but is the same on rerun. */
export function quizOfDay(pool, day = dayNumber()) {
  if (!pool.length) return null;
  const item = pool[day % pool.length];
  const options = [item.answer, ...item.wrong];
  const order = options.map((_, i) => i).sort((a, b) => ((a * 7 + day) % 11) - ((b * 7 + day) % 11));
  const explanation = `${item.course}, κεφάλαιο ${item.chapter}: ${item.chapterTitle}`;
  return {
    id: item.id,
    question: item.question,
    options: order.map(i => options[i]),
    correct: order.indexOf(0),
    explanation: explanation.length <= LIMITS.explanation
      ? explanation : explanation.slice(0, explanation.lastIndexOf(' ', LIMITS.explanation - 2)) + '…',
    href: SITE + String(item.href || '').replace(/^\.?\//, ''),
  };
}

/** The declared counting rule for one watched file: a list's length, or the length of one key. */
export function countIn(json, how) {
  if (how === 'length') return Array.isArray(json) ? json.length : 0;
  const part = json && json[how];
  return Array.isArray(part) ? part.length : 0;
}

/* The file as it was at a commit: null when it genuinely did not exist, undefined when it could not be
   read. An unreadable file once produced "Προστέθηκαν 314 ερωτήσεις" for a file that had not changed,
   so a count that cannot be proved is not published. */
function historicalJson(ref, file) {
  const git = args => execFileSync(trustedExecutable('git'), args, {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
  });
  let commit;
  try { commit = git(['rev-parse', '--verify', ref + '^{commit}']).trim(); } catch { return undefined; }
  for (const path of ['site/' + file, file]) {
    let entry;
    try { entry = git(['ls-tree', '--full-tree', commit, '--', path]); } catch { return undefined; }
    if (!entry) continue;
    try { return JSON.parse(git(['show', commit + ':' + path])); } catch { return undefined; }
  }
  return null;
}
const previous = file => historicalJson('HEAD~1', file);

/** One line per watched file that grew, with the number measured in the file, never retyped. */
export function contentText(watch, read = f => JSON.parse(readFileSync(join(ROOT, f), 'utf8')), was = previous) {
  const lines = [];
  for (const item of watch.items || []) {
    let now;
    try { now = countIn(read(item.file), item.count); } catch { continue; }
    const before = was(item.file);
    if (before === undefined) continue;
    const then = before === null ? 0 : countIn(before, item.count);
    if (now <= then) continue;
    const added = now - then;
    lines.push(`${added === 1 ? 'Προστέθηκε' : 'Προστέθηκαν'} ${added} ${added === 1 ? item.one : item.many}` +
      `, σύνολο ${now}.${item.href ? ' ' + item.href : ''}`);
  }
  if (!lines.length) return '';
  return `Νέο στο ΕΚΑΒ Σπουδή\n\n${lines.join('\n')}`.slice(0, LIMITS.text);
}

const openButton = (text, url) => ({ inline_keyboard: [[{ text, url }]] });

/* ---------- Telegram ---------- */

function api(token) {
  return async (method, body = {}) => {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const out = await r.json().catch(() => ({}));
    // The description never contains the token, so it is safe to print.
    if (!out.ok) throw new Error(`${method}: ${out.error_code || r.status} ${out.description || 'no description'}`);
    return out.result;
  };
}

/** The discussion group linked to the channel: where comments live. */
async function discussion(call, channel) {
  const chat = await call('getChat', { chat_id: channel });
  return chat.linked_chat_id || null;
}

/* After a channel post, Telegram forwards a copy to the discussion group; comments are replies to that
   copy. It is pinned there, so a later run finds it again with getChat and no stored state. */
async function pinDiscussionCopy(call, group, postId) {
  let offset;
  for (let attempt = 0; attempt < 6; attempt++) {
    const updates = await call('getUpdates', { offset, timeout: 5, allowed_updates: ['message'] });
    for (const u of updates) {
      offset = u.update_id + 1;
      const m = u.message;
      const from = m && (m.forward_origin?.message_id ?? m.forward_from_message_id);
      if (m && m.chat.id === group && m.is_automatic_forward && from === postId) {
        await call('pinChatMessage', { chat_id: group, message_id: m.message_id, disable_notification: true });
        await call('getUpdates', { offset, timeout: 0 });
        return m.message_id;
      }
    }
  }
  return null;
}

async function main() {
  const [mode] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const dry = process.argv.includes('--dry-run');
  const modes = ['release', 'content', 'tip', 'quiz', 'check'];
  if (!modes.includes(mode)) {
    console.error(`Usage: node tools/telegram/post.mjs <${modes.join('|')}> [--dry-run]`);
    process.exit(2);
  }
  const file = f => JSON.parse(readFileSync(join(ROOT, ...f.split('/')), 'utf8'));
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const channel = process.env.TELEGRAM_CHANNEL;
  const ready = Boolean(token && channel);
  const call = ready ? api(token) : null;
  const say = (what, text) => console.log(`--- ${what}, ${text.length} characters${dry || !ready ? ', not sent' : ''} ---\n${text}`);

  if (mode === 'check') {
    if (!token) return console.log('Λείπει το secret TELEGRAM_BOT_TOKEN.');
    if (!channel) return console.log('Λείπει το secret TELEGRAM_CHANNEL, π.χ. @ekab_spoudi.');
    const me = await call('getMe');
    console.log(me.is_bot ? 'Bot: το token είναι έγκυρο.' : 'Το token δεν ανήκει σε bot.');
    const admin = await call('getChatMember', { chat_id: channel, user_id: me.id });
    console.log(`Κανάλι: ${admin.status === 'administrator' && admin.can_post_messages ? 'διαχειριστής με δικαίωμα δημοσίευσης' : 'ΔΕΝ είναι διαχειριστής με δικαίωμα δημοσίευσης'}`);
    const group = await discussion(call, channel);
    if (!group) return console.log('Το κανάλι δεν έχει συνδεδεμένη ομάδα συζήτησης, άρα δεν υπάρχουν σχόλια.');
    const inGroup = await call('getChatMember', { chat_id: group, user_id: me.id });
    console.log(`Ομάδα συζήτησης: ${inGroup.status === 'administrator' && inGroup.can_pin_messages ? 'διαχειριστής με δικαίωμα καρφιτσώματος' : 'ΔΕΝ είναι διαχειριστής με δικαίωμα καρφιτσώματος'}`);
    return;
  }

  if (mode === 'release') {
    const now = file('version.json');
    const before = previous('version.json');
    if (before === undefined) return console.log('release: the previous version.json could not be read, posted nothing');
    const post = announceText(now, before);
    const comment = post ? '' : changesText(now, before);
    if (!post && !comment) return console.log('release: nothing new to say, posted nothing');
    if (post) {
      say('channel post', post);
      if (dry || !ready) return;
      const sent = await call('sendMessage', { chat_id: channel, text: post, reply_markup: openButton('Άνοιγμα', SITE) });
      const group = await discussion(call, channel);
      const pinned = group ? await pinDiscussionCopy(call, group, sent.message_id) : null;
      console.log(`release: posted, ${pinned ? 'its discussion copy is pinned for comments' : 'no discussion copy was pinned'}`);
      return;
    }
    say('comment under the pinned announcement', comment);
    if (dry || !ready) return;
    const group = await discussion(call, channel);
    const pinned = group && (await call('getChat', { chat_id: group })).pinned_message;
    if (!pinned) return console.log('release: no pinned announcement in the discussion group, posted nothing');
    await call('sendMessage', { chat_id: group, text: comment, reply_parameters: { message_id: pinned.message_id } });
    console.log('release: comment posted');
    return;
  }

  if (mode === 'content' || mode === 'tip') {
    const text = mode === 'content' ? contentText(file('tools/telegram/content-watch.json')) : tipText(file('tools/telegram/tips.json'));
    if (!text) return console.log(`${mode}: nothing to say, posted nothing`);
    say(mode, text);
    if (dry || !ready) return;
    await call('sendMessage', { chat_id: channel, text, reply_markup: openButton('Άνοιγμα', SITE) });
    return console.log(`${mode}: posted`);
  }

  // quiz
  const bank = file('content/saek/exam-bank.json');
  const mcq = file('content/saek/exam-mcq.json');
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const q = quizOfDay(pool);
  if (!q) return console.log('quiz: the pool is empty, posted nothing');
  say(`quiz ${q.id}, 1 of ${pool.length}`, `${q.question}\n${q.options.map((o, i) => `${i === q.correct ? '*' : ' '} ${o}`).join('\n')}\n(${q.explanation})\n${q.href}`);
  if (dry || !ready) return;
  await call('sendPoll', {
    chat_id: channel,
    question: q.question,
    options: q.options.map(text => ({ text })),
    type: 'quiz',
    correct_option_id: q.correct,
    explanation: q.explanation,
    is_anonymous: true,
    reply_markup: openButton('Διάβασε το κεφάλαιο', q.href),
  });
  console.log('quiz: posted');
}

if (process.argv[1] && process.argv[1].endsWith('post.mjs')) {
  main().catch(e => {
    console.error(String(e.message || e));
    process.exit(1);
  });
}
