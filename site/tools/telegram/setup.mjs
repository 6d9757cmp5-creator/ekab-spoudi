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

export const TAGS = Object.freeze(['συμβουλή', 'κουίζ', 'οδηγός', 'νέα', 'χαλαρά']);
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
    const today = postsFor(athensDate(), posts);
    if (!today.length) return console.log(`weekly: nothing dated ${athensDate()}`);
    for (const p of today) {
      const where = { chat_id: chat, ...(p.topic && p.topic !== 'general' ? { message_thread_id: topics[p.topic] } : {}), disable_notification: Boolean(p.silent) };
      console.log(`--- weekly ${p.date} → ${p.topic}${p.silent ? ' (silent)' : ''} ---\n${p.text || p.question}`);
      if (p.type === 'text') {
        await step('weekly post', () => call('sendMessage', { ...where, text: p.text, link_preview_options: { is_disabled: true },
          ...(p.button ? { reply_markup: { inline_keyboard: [[{ text: p.button, url: SITE }]] } } : {}) }).then(() => ''));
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
  await step('photo', async () => {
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
    if (pinned && String(pinned.text || '').startsWith(WELCOME.split('\n')[0])) return 'already pinned';
    const sent = await call('sendMessage', { chat_id: chat, text: WELCOME, link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: 'Άνοιγμα της εφαρμογής', url: SITE }]] } });
    await call('pinChatMessage', { chat_id: chat, message_id: sent.message_id, disable_notification: true });
  });
  for (const name of INVITE_LINKS) {
    await step(`invite link «${name}»`, async () => (await call('createChatInviteLink', { chat_id: chat, name })).invite_link);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(e.message); process.exit(1); });
}
