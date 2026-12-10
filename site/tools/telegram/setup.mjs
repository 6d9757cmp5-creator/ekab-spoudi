/* ΕΚΑΒ Σπουδή στο Telegram: one-off group setup and the hand-written posts of the first week.

   setup   photo, description, topic icons, the pinned "Start here" message and one invite link per place
           the group is promoted, so it shows where new members come from. Run once, by hand; running it
           again replaces the photo and description and pins a new "Start here".
   weekly  posts the hand-written post dated today (Greek time) from week-posts.json, if there is one.
           The daily schedule runs it after the quiz, so each post goes out on its own day.

   Everything sent is written by a person: the medical text comes from tips.json and the ΣΑΕΚ bank.
   A right the bot does not have is reported and skipped; nothing else stops.

   Run: node tools/telegram/setup.mjs <setup|weekly> [--dry-run] */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE = 'https://6d9757cmp5-creator.github.io/ekab-spoudi/';

export const DESCRIPTION = 'ΕΚΑΒ Σπουδή · Διασώστες, ΣΑΕΚ, ΕΟΠΠΕΠ\n' +
  'Ερώτηση εξάσκησης κάθε μέρα, συμβουλή κάθε Δευτέρα, απορίες με συμφοιτητές. Δωρεάν, χωρίς διαφημίσεις.\n' +
  'Εφαρμογή: /site';

export const TAGS = Object.freeze(['συμβουλή', 'κουίζ', 'όρος', 'οδηγός', 'νέα', 'χαλαρά']);
export const tag = (name, group = 'ekab_spoudi') => `#${name}@${group}`;

export const WELCOME = [
  '👋 Καλώς ήρθες στην ΕΚΑΒ Σπουδή',
  '',
  'Για σπουδαστές ΣΑΕΚ, υποψήφιους ΕΟΠΠΕΠ και εν ενεργεία διασώστες.',
  '',
  '📍 Πού είναι τι',
  '• Ανακοινώσεις: νέα της εφαρμογής, η συμβουλή της Δευτέρας, η κατάταξη της Κυριακής',
  '• Ερώτηση της ημέρας: ένα κουίζ κάθε απόγευμα',
  '• Απορίες: ρώτα ό,τι δεν κατάλαβες',
  '• Εξετάσεις / Πρακτικές: ημερομηνίες και ωράρια',
  '• Γενικά: γνωριμίες, ομάδες μελέτης',
  '',
  '⌨️ Εντολές',
  '/site ανοίγει την εφαρμογή · /quiz η εξάσκηση · /help βοήθεια',
  '',
  '📏 Κανόνες',
  '1. Σεβασμός, χωρίς προσωπικές επιθέσεις.',
  '2. Χωρίς στοιχεία ασθενών, ούτε φωτογραφίες.',
  '3. Χωρίς διαφημίσεις και άσχετα links.',
  '4. Κάθε συζήτηση στη σωστή υποενότητα.',
  '5. Εκπαιδευτικό υλικό, όχι οδηγία: ισχύουν τα επίσημα πρωτόκολλα του ΕΚΑΒ.',
  '',
  '🏷 Ετικέτες',
  TAGS.map(t => tag(t)).join(' · '),
].join('\n');

/* The icon of each topic, chosen from Telegram's own topic icons by emoji, in order of preference.
   The General topic cannot have a custom icon. */
export const TOPIC_ICONS = Object.freeze({
  announcements: ['📣', '📰', '❗️', '⚡️'],
  quiz: ['🧠', '❓', '🎯', '💡'],
  disputes: ['💬', '❓', '🙋', '📝'],
  examsAndPractical: ['🎓', '📅', '📚', '✍️'],
});

/* One invite link per place the group is promoted; the member count of each shows what works. */
export const INVITE_LINKS = Object.freeze(['Εφαρμογή ΕΚΑΒ Σπουδή', 'Instagram', 'Facebook', 'TikTok', 'Φίλοι']);

/** The icon of a topic: the first preferred emoji Telegram offers, otherwise none. */
export function pickIcon(stickers, wanted) {
  const strip = s => String(s || '').replace(/️/g, '');
  for (const emoji of wanted) {
    const hit = stickers.find(s => strip(s.emoji) === strip(emoji) && s.custom_emoji_id);
    if (hit) return hit.custom_emoji_id;
  }
  return null;
}

/** Today's date in Greece, YYYY-MM-DD, the date the posts of week-posts.json are written for. */
export function athensDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pick = (list, n) => list[((n % list.length) + list.length) % list.length];

/** Only glossary terms whose source points at the exact section that says it. */
export const verifiedTerms = glossary => (glossary.items || []).filter(t => t.sourceType === 'direct-section' && t.term && t.definition && /^https:\/\//.test(t.source || ''));

/* The repeating post of a weekday after rotation.start (Greek dates): Tuesday a glossary term, Thursday a
   tool of the app, Friday a question to the group, Saturday a light poll sent silently. Monday (tip),
   Sunday (leaderboard) and the daily quiz are left to post.mjs. Each list moves on one item a week. */
/** Every ΣΑΕΚ chapter once, taking one chapter from each course in turn so that weeks vary in subject. */
export function chapterOrder(bank) {
  const byKey = new Map();
  for (const x of bank.items || bank) {
    const key = `${x.courseId}|${x.chapter}`;
    if (!byKey.has(key) && x.chapterTitle && x.href) byKey.set(key, { course: x.course, courseId: x.courseId, semester: x.semester, chapter: x.chapter, title: x.chapterTitle, href: x.href });
  }
  return [...byKey.values()].sort((a, b) => a.chapter - b.chapter || String(a.courseId).localeCompare(String(b.courseId)));
}
/** Reviewed EOPPEP questions, in a fixed order that jumps across the bank instead of following it. */
export function eoppepOrder(rubrics) {
  const list = Array.isArray(rubrics) ? rubrics : rubrics.items || [];
  const ok = list.filter(x => x.answerStatus === 'reviewed_educational' && x.question && x.answer && /^https:\/\//.test(x.sourceUrl || ''));
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  let step = 37; while (ok.length && gcd(step, ok.length) !== 1) step++;
  return ok.map((_, i) => ok[(i * step) % ok.length]);
}

export function rotationPost(date, rotation, glossary, sources = {}) {
  if (!rotation || date < rotation.start) return null;
  const day = new Date(date + 'T12:00:00Z');
  const week = Math.floor((day - new Date(rotation.start + 'T12:00:00Z')) / (7 * 86400000));
  const weekday = day.getUTCDay();
  if (weekday === 2) {
    const terms = verifiedTerms(glossary);
    if (!terms.length) return null;
    const t = pick(terms, week);
    const names = [t.en, ...(t.symbols || [])].filter(Boolean).map(escapeHtml).join(' · ');
    const host = new URL(t.source).hostname.replace(/^www\./, '');
    return { date, topic: 'announcements', type: 'text', html: true,
      text: `${pick(rotation.termIntros, week)}\n\n<b>${escapeHtml(t.term)}</b>${names ? ` (${names})` : ''}\n${escapeHtml(t.definition)}\n\n` +
        `Πηγή: <a href="${escapeHtml(t.source)}">${escapeHtml(host)}</a>\nΌλοι οι όροι: αναζήτηση της εφαρμογής → Ιατρικό λεξικό.\n\n${tag('όρος')}`,
      button: 'Άνοιγμα της εφαρμογής' };
  }
  if (weekday === 3 && sources.eoppep?.length) {
    const q = pick(sources.eoppep, week);
    return { date, topic: 'announcements', type: 'text', html: true,
      text: `🎓 Ερώτηση ΕΟΠΠΕΠ της εβδομάδας\n\n${escapeHtml(q.question)}\n\nΣκέψου την απάντηση και μετά πάτα για να τη δεις:\n` +
        `<tg-spoiler>${escapeHtml(q.answer)}</tg-spoiler>\n\nΕνδεικτική εκπαιδευτική απάντηση, όχι επίσημο λυσάρι. ` +
        `Πηγή: <a href="${escapeHtml(q.sourceUrl)}">${escapeHtml(new URL(q.sourceUrl).hostname.replace(/^www\./, ''))}</a>\n\n${tag('κουίζ')}`,
      button: 'Εξάσκηση ΕΟΠΠΕΠ', path: 'theory.html?mode=exam&section=practice' };
  }
  if (weekday === 0 && sources.chapters?.length) {
    const c = pick(sources.chapters, week);
    return { date, topic: 'announcements', type: 'text', silent: true,
      text: `📚 Κεφάλαιο της Κυριακής\n\n${c.course} (${c.semester}΄ εξάμηνο), κεφάλαιο ${c.chapter}\n${c.title}\n\nΔέκα λεπτά διάβασμα για να ξεκινήσει καλά η εβδομάδα.\n\n${tag('οδηγός')}`,
      button: 'Άνοιγμα του κεφαλαίου', path: c.href };
  }
  if (weekday === 4) {
    const f = pick(rotation.features, week);
    return { date, topic: 'announcements', type: 'text',
      text: `🧰 Ήξερες ότι η εφαρμογή έχει…\n\n${f.title}\n${f.text}.\n\n${tag('οδηγός')}`, button: f.title, path: f.path };
  }
  if (weekday === 5) {
    return { date, topic: 'general', type: 'text', text: `💬 Ερώτηση της εβδομάδας\n\n${pick(rotation.questions, week)}\n\n${tag('νέα')}` };
  }
  if (weekday === 6) {
    const p = pick(rotation.polls, week);
    return { date, topic: 'general', type: 'poll', silent: true, question: p.question, options: p.options };
  }
  return null;
}

/** The posts dated today, each checked against Telegram's limits before anything is sent. */
export function postsFor(date, posts) {
  return posts.filter(p => p.date === date);
}
export function checkPost(p) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) throw new Error('date must be YYYY-MM-DD');
  if (p.type === 'text') { if (!p.text || p.text.length > 4096) throw new Error(`${p.date}: text missing or over 4096`); return; }
  if (p.type !== 'quiz' && p.type !== 'poll') throw new Error(`${p.date}: unknown type ${p.type}`);
  if (!p.question || p.question.length > 300) throw new Error(`${p.date}: question missing or over 300`);
  if (!Array.isArray(p.options) || p.options.length < 2 || p.options.length > 10 || p.options.some(o => !o || o.length > 100)) throw new Error(`${p.date}: 2–10 options of up to 100 characters`);
  if (p.type === 'quiz' && !(Number.isInteger(p.correct) && p.correct >= 0 && p.correct < p.options.length)) throw new Error(`${p.date}: quiz needs the correct option`);
  if (p.explanation && p.explanation.length > 200) throw new Error(`${p.date}: explanation over 200`);
}

function api(token) {
  return async (method, body = {}) => {
    const form = body instanceof FormData;
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      ...(form ? {} : { headers: { 'content-type': 'application/json' } }),
      body: form ? body : JSON.stringify(body),
    });
    const out = await r.json().catch(() => ({}));
    // The description never contains the token, so it is safe to print.
    if (!out.ok) throw new Error(`${method}: ${out.error_code || r.status} ${out.description || 'no description'}`);
    return out.result;
  };
}

async function main() {
  const [mode] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const dry = process.argv.includes('--dry-run');
  if (!['setup', 'weekly'].includes(mode)) { console.error('Usage: node tools/telegram/setup.mjs <setup|weekly> [--dry-run]'); process.exit(2); }
  const file = f => JSON.parse(readFileSync(join(ROOT, ...f.split('/')), 'utf8'));
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHANNEL;
  const live = Boolean(token && chat) && !dry;
  const call = live ? api(token) : null;
  const topics = file('tools/telegram/topics.json');
  // A missing right is reported and the next step still runs.
  const step = async (what, run) => {
    if (!live) return console.log(`${what}: not sent (${dry ? 'dry run' : 'no secrets'})`);
    try { const out = await run(); console.log(`${what}: OK${out ? ' · ' + out : ''}`); }
    catch (e) { console.log(`${what}: ΔΕΝ έγινε · ${e.message}`); }
  };

  if (mode === 'weekly') {
    const posts = file('tools/telegram/week-posts.json').posts;
    posts.forEach(checkPost);
    const date = process.env.WEEKLY_DATE || athensDate();
    let today = postsFor(date, posts);
    if (!today.length) {
      const rotated = rotationPost(date, file('tools/telegram/weekly-rotation.json'), file('medical-terms.json'), {
        eoppep: eoppepOrder(file('official_questions.json')),
        chapters: chapterOrder(file('content/saek/exam-bank.json')),
      });
      if (rotated) { checkPost(rotated); today = [rotated]; }
    }
    if (!today.length) return console.log(`weekly: nothing for ${date}`);
    for (const p of today) {
      const where = { chat_id: chat, ...(p.topic && p.topic !== 'general' ? { message_thread_id: topics[p.topic] } : {}), disable_notification: Boolean(p.silent) };
      console.log(`--- weekly ${p.date} → ${p.topic}${p.silent ? ' (silent)' : ''} ---\n${p.text || p.question}`);
      if (p.type === 'text') {
        await step('weekly post', () => call('sendMessage', { ...where, text: p.text, link_preview_options: { is_disabled: true },
          ...(p.html ? { parse_mode: 'HTML' } : {}),
          ...(p.button ? { reply_markup: { inline_keyboard: [[{ text: p.button, url: SITE + (p.path || '') }]] } } : {}) }).then(() => ''));
      } else {
        await step('weekly poll', () => call('sendPoll', { ...where, question: p.question, options: p.options.map(text => ({ text })),
          is_anonymous: true, ...(p.type === 'quiz' ? { type: 'quiz', correct_option_id: p.correct, explanation: p.explanation } : {}) }).then(() => ''));
      }
    }
    return;
  }

  // setup
  const me = live ? await call('getMe') : null;
  if (live) {
    const m = await call('getChatMember', { chat_id: chat, user_id: me.id });
    const rights = ['can_change_info', 'can_pin_messages', 'can_invite_users', 'can_manage_topics'].filter(r => !m[r]);
    console.log(rights.length ? `Λείπουν δικαιώματα του bot: ${rights.join(', ')}` : 'Το bot έχει όλα τα δικαιώματα που χρειάζονται.');
  }
  console.log(`--- description, ${DESCRIPTION.length} characters ---\n${DESCRIPTION}`);
  // A second run must not add a photo to the history again or make a second set of invite links (the bot
  // cannot list the existing ones): both happen only when missing, or with --photo / --links.
  const current = live ? await call('getChat', { chat_id: chat }) : {};
  const wantPhoto = !current.photo || process.argv.includes('--photo');
  const wantLinks = process.argv.includes('--links') || !current.photo;
  if (!wantPhoto) console.log('photo: already set, kept (--photo to replace it)');
  if (wantPhoto) await step('photo', async () => {
    const form = new FormData();
    form.append('chat_id', chat);
    form.append('photo', new Blob([readFileSync(join(ROOT, 'media', 'viber-icon.jpg'))], { type: 'image/jpeg' }), 'ekab-spoudi.jpg');
    await call('setChatPhoto', form);
  });
  await step('description', () => call('setChatDescription', { chat_id: chat, description: DESCRIPTION }));
  const stickers = live ? await call('getForumTopicIconStickers').catch(() => []) : [];
  for (const [key, wanted] of Object.entries(TOPIC_ICONS)) {
    if (!topics[key]) { console.log(`icon ${key}: no topic number, skipped`); continue; }
    await step(`icon ${key}`, async () => {
      const id = pickIcon(stickers, wanted);
      if (!id) throw new Error(`none of ${wanted.join(' ')} offered`);
      await call('editForumTopic', { chat_id: chat, message_thread_id: topics[key], icon_custom_emoji_id: id });
    });
  }
  console.log(`--- welcome, ${WELCOME.length} characters ---\n${WELCOME}`);
  await step('welcome pinned in General', async () => {
    // Already pinned (by a run or by hand): nothing is sent again.
    const pinned = (await call('getChat', { chat_id: chat })).pinned_message;
    if (pinned && String(pinned.text || '').startsWith(WELCOME.split('\n')[0])) {
      // The bot's own pinned welcome is brought up to date in place, never sent twice.
      if (pinned.text === WELCOME || !pinned.from?.is_bot) return 'already pinned';
      await call('editMessageText', { chat_id: chat, message_id: pinned.message_id, text: WELCOME, link_preview_options: { is_disabled: true },
        reply_markup: { inline_keyboard: [[{ text: 'Άνοιγμα της εφαρμογής', url: SITE }]] } });
      return 'updated in place';
    }
    const sent = await call('sendMessage', { chat_id: chat, text: WELCOME, link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: 'Άνοιγμα της εφαρμογής', url: SITE }]] } });
    await call('pinChatMessage', { chat_id: chat, message_id: sent.message_id, disable_notification: true });
  });
  if (!wantLinks) return console.log('invite links: made on the first setup, not made again (--links for a new set)');
  for (const name of INVITE_LINKS) {
    await step(`invite link «${name}»`, async () => (await call('createChatInviteLink', { chat_id: chat, name })).invite_link);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(e.message); process.exit(1); });
}
