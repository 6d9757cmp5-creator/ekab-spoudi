/* ΕΚΑΒ Σπουδή στο Telegram: one-off group setup and the hand-written posts of the first week.

   setup   photo, description, topic icons, the pinned "Start here" message and one invite link per place
           the group is promoted, so it shows where new members come from. Run once, by hand; running it
           again replaces the photo and description and pins a new "Start here".
   weekly  posts the hand-written post dated today (Greek time) from week-posts.json, if there is one.
           The daily schedule runs it after the quiz, so each post goes out on its own day.

   Everything sent is written by a person: the medical text comes from tips.json and the ΣΑΕΚ bank.
   A right the bot does not have is reported and skipped; nothing else stops.

   Run: node tools/telegram/setup.mjs <setup|weekly> [--dry-run] */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { STUDY_TECHNIQUES, SOURCES as STUDY_SOURCES } from '../../services/study-plan/plan.mjs';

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
  '• Ανακοινώσεις: νέα, η συμβουλή της Δευτέρας, το θέμα της εβδομάδας',
  '• Ερώτηση της ημέρας: ένα κουίζ κάθε απόγευμα',
  '• Απορίες: ρώτα ό,τι δεν κατάλαβες',
  '• Εξετάσεις / Πρακτικές: ημερομηνίες και ωράρια',
  '• Γενικά: γνωριμίες, ομάδες μελέτης',
  '',
  '📱 Εφαρμογή',
  'Πάτα το κουμπί παρακάτω για να ανοίξεις την εφαρμογή εξάσκησης.',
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

/** Every ΣΑΕΚ chapter once, taking one chapter from each course in turn so that weeks vary in subject. */
export function chapterOrder(bank) {
  const byKey = new Map();
  for (const x of bank.items || bank) {
    const key = `${x.courseId}|${x.chapter}`;
    if (!byKey.has(key) && x.chapterTitle && x.href) byKey.set(key, { course: x.course, courseId: x.courseId, semester: x.semester, chapter: x.chapter, title: x.chapterTitle, href: x.href });
  }
  return [...byKey.values()].sort((a, b) => a.chapter - b.chapter || String(a.courseId).localeCompare(String(b.courseId)));
}
/** A fixed order that jumps across a list instead of following it, so that neighbouring weeks differ. */
function spread(list, start = 37) {
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  let step = start; while (list.length > 1 && gcd(step, list.length) !== 1) step++;
  return list.map((_, i) => list[(i * step) % list.length]);
}
/** Reviewed EOPPEP questions with a source, as the app publishes them. */
export function eoppepOrder(questions) {
  const list = Array.isArray(questions) ? questions : questions.items || [];
  return spread(list.filter(x => x.answerStatus === 'reviewed_educational' && x.question && x.answer && /^https:\/\//.test(x.sourceUrl || '')));
}
/** ERC 2025 exercises of the app that are source-checked or scientifically supported, with a source. */
export function ercExercises(exercises) {
  const ok = new Set(['source_checked', 'scientifically_supported_exercise']);
  return spread(exercises.filter(x => ok.has(x.reviewStatus) && /^https:\/\//.test(x.source || '') && Array.isArray(x.options) &&
    Number.isInteger(x.answer) && x.options[x.answer] && x.explanation && x.explanation.length <= 200 &&
    x.options.length >= 2 && x.options.length <= 10 && x.options.every(o => o.length <= 100) && x.question.length <= 289), 29);
}
/** The key points of the five ERC 2025 seminars, each with its seminar's first web source. */
export function seminarPoints(seminars) {
  const out = [];
  for (const s of seminars) {
    const source = (s.sources || []).find(u => /^https:\/\//.test(u));
    if (!source) continue;
    for (const u of s.units || []) if (Array.isArray(u) && u.length >= 4 && u.every(Boolean)) out.push({ seminar: s.name, guidelines: s.guidelines, source, unit: u });
  }
  return spread(out, 7);
}
/** The official school textbooks, read in order three pages at a time, never across a chapter. */
export function bookSteps(books, size = 3) {
  const steps = [];
  let cur = null;
  for (const p of books.items || books) {
    if (!p.pdf || !/^https:\/\//.test(p.pdf)) continue;
    if (!cur || cur.book !== p.book || cur.chapter !== p.chapter || cur.pages.length === size) {
      cur = { book: p.book, chapter: p.chapter, pdf: p.pdf, pages: [] };
      steps.push(cur);
    }
    cur.pages.push({ page: p.page, pdfPage: p.pdfPage });
  }
  return steps;
}
/** Several lists merged in proportion to their size, so every kind keeps turning up through the years. */
export function interleave(...lists) {
  return lists.flatMap((list, k) => list.map((item, i) => ({ item, at: (i + 0.5) / list.length, k })))
    .sort((a, b) => a.at - b.at || a.k - b.k).map(x => x.item);
}

/* What each morning post is made of. Medical text is never written here: it is read from the app's own
   reviewed files, with their sources. Monday the tips and ERC exercises, Tuesday glossary terms, ERC seminar
   key points and the rest of the ERC exercises, Wednesday EOPPEP, Thursday the app's tools and the official
   textbooks, Friday a question to the group, Saturday a light poll, Sunday a ΣΑΕΚ chapter. */
/** Days until a YYYY-MM-DD date (Athens time). Negative when already past. */
function daysUntil(isoDate, now = athensDate()) {
  const msPerDay = 86400000;
  return Math.ceil((new Date(isoDate) - new Date(now)) / msPerDay);
}

/** Monday countdown post when an EOPPEP exam date is configured and ≤ 90 days away. */
function eoppepCountdown(rotation, date) {
  if (!rotation.eoppepExamDate) return null;
  const days = daysUntil(rotation.eoppepExamDate, date);
  if (days < 0 || days > 90) return null;
  const urgency = days <= 14 ? '🔴' : days <= 30 ? '🟡' : '🟢';
  const text = days === 0
    ? `${urgency} Σήμερα είναι η εξέταση ΕΟΠΠΕΠ!\n\nΚαλή επιτυχία σε όλους. Η εφαρμογή είναι εδώ για τελευταία επανάληψη.\n\n#νέα@ekab_spoudi`
    : `${urgency} Countdown ΕΟΠΠΕΠ: ${days} ${days === 1 ? 'μέρα' : 'μέρες'}\n\nΗ εξέταση είναι στις ${rotation.eoppepExamDate.split('-').reverse().join('/')}.\n${days <= 30 ? 'Τελική επανάληψη: εστίασε στα κεφάλαια ΣΑΕΚ και τις ερωτήσεις ΕΟΠΠΕΠ.' : 'Η σταθερή καθημερινή επανάληψη φέρνει αποτέλεσμα.'}\n\n#νέα@ekab_spoudi`;
  return { kind: 'countdown', text };
}

/* The daily countdown: one message in General that is pinned and edited each morning, not re-posted. It is
   found by its first line, so no id has to be stored between runs. */
export const COUNTDOWN_MARK = 'Αντίστροφη μέτρηση ΕΟΠΠΕΠ';
const THEME_MARK = 'Το θέμα της εβδομάδας';

/** The countdown text for a date: days left to the EOPPEP exam, or nothing once the exam has passed. */
export function countdownText(examDate, date) {
  if (!examDate) return null;
  const days = daysUntil(examDate, date);
  if (days < 0) return null;
  const when = examDate.split('-').reverse().join('/');
  if (days === 0) return `${COUNTDOWN_MARK}: σήμερα!\n\nΗ εξέταση είναι σήμερα, ${when}. Καλή επιτυχία σε όλους.`;
  return `${COUNTDOWN_MARK}: ${days} ${days === 1 ? 'μέρα' : 'μέρες'}\n\nΗ εξέταση είναι στις ${when}.`;
}

/** The countdown lives in the Εξετάσεις / Πρακτικές topic. Its message id is kept in countdown-state.json (saved to the
    state branch by the workflow), so the same message is edited each day and never posted twice. */
export async function updateCountdownPin(call, chat, examDate, date, state, examsThread) {
  const text = countdownText(examDate, date);
  if (!text) return 'no exam date ahead, nothing to update';
  if (state.countdownMessageId) {
    if (state.countdownText === text) return 'countdown already current';
    try {
      await call('editMessageText', { chat_id: chat, message_id: state.countdownMessageId, text, link_preview_options: { is_disabled: true } });
      state.countdownText = text;
      return 'countdown updated';
    } catch (e) {
      // The message was deleted by hand: a new one is posted below.
      console.log(`countdown message gone (${e.message}), posting a new one`);
    }
  }
  const sent = await call('sendMessage', { chat_id: chat, message_thread_id: examsThread, text, link_preview_options: { is_disabled: true }, disable_notification: true });
  await call('pinChatMessage', { chat_id: chat, message_id: sent.message_id, disable_notification: true });
  state.countdownMessageId = sent.message_id;
  state.countdownText = text;
  return 'countdown posted and pinned in Εξετάσεις / Πρακτικές';
}

/** Weeks since the rotation's start date — the same count the rest of this file uses. */
export function weekFromStart(rotation, date) {
  const start = new Date(String(rotation && rotation.start) + 'T12:00:00Z');
  if (Number.isNaN(start.getTime())) return 0;
  return Math.max(0, Math.floor((new Date(date + 'T12:00:00Z') - start) / (7 * 86400000)));
}

/** The pinned "theme of the week" text. Returns null when the rotation has no themes. */
export function weeklyThemeText(rotation, week) {
  const themes = rotation && rotation.weeklyThemes;
  if (!Array.isArray(themes) || !themes.length) return null;
  const theme = themes[week % themes.length];
  if (!theme || !theme.title) return null;
  return `${THEME_MARK}: ${theme.title}\n\n${theme.description || ''}`.trim();
}

/** Keeps one pinned message in Ανακοινώσεις showing this week's theme. It is edited, never re-sent, so the
    topic does not fill up with one message a week. The message id is kept in theme-state.json. */
export async function updateThemePin(call, chat, rotation, week, state, announcementsThread) {
  const text = weeklyThemeText(rotation, week);
  if (!text) return 'no weekly themes, nothing to pin';
  if (state.themeMessageId) {
    if (state.themeText === text) return 'theme already current';
    try {
      await call('editMessageText', { chat_id: chat, message_id: state.themeMessageId, text, link_preview_options: { is_disabled: true } });
      state.themeText = text;
      return 'theme updated';
    } catch (e) {
      // Someone deleted it by hand: a new one is posted below.
      console.log(`theme message gone (${e.message}), posting a new one`);
    }
  }
  const sent = await call('sendMessage', { chat_id: chat, message_thread_id: announcementsThread, text, link_preview_options: { is_disabled: true }, disable_notification: true });
  await call('pinChatMessage', { chat_id: chat, message_id: sent.message_id, disable_notification: true });
  state.themeMessageId = sent.message_id;
  state.themeText = text;
  return 'theme posted and pinned in Ανακοινώσεις';
}

/** Weekly theme announcement for Monday based on the week number. */
function weeklyTheme(rotation, week) {
  const themes = rotation.weeklyThemes;
  if (!Array.isArray(themes) || !themes.length) return null;
  return { kind: 'theme', theme: themes[week % themes.length] };
}

export function weeklyPools(rotation, data) {
  const terms = verifiedTerms(data.glossary).map(t => ({ kind: 'term', t }));
  const erc = ercExercises(data.exercises || []).map(e => ({ kind: 'erc', e }));
  const study = STUDY_TECHNIQUES.map(s => ({ kind: 'study', s, source: STUDY_SOURCES.find(x => x.id === s.source) })).filter(e => e.source);
  const monErc = Math.max(0, Math.min(erc.length, 105 - (data.tips || []).length - study.length));
  return {
    1: interleave((data.tips || []).map(t => ({ kind: 'tip', t })), study, erc.slice(0, monErc)),
    2: interleave(terms, seminarPoints(data.seminars || []).map(s => ({ kind: 'seminar', s })), erc.slice(monErc)),
    3: eoppepOrder(data.official || []).map(q => ({ kind: 'eoppep', q })),
    4: interleave(rotation.features.map(f => ({ kind: 'tool', f })), bookSteps(data.books || []).map(b => ({ kind: 'book', b }))),
    5: rotation.questions.map(q => ({ kind: 'question', q })),
    6: rotation.polls.map(p => ({ kind: 'poll', p })),
    0: chapterOrder(data.bank || []).map(c => ({ kind: 'chapter', c })),
  };
}

const link = url => `<a href="${escapeHtml(url)}">${escapeHtml(new URL(url).hostname.replace(/^www\./, ''))}</a>`;

/** The app files the morning posts are read from. */
export function loadWeeklyData(file) {
  return {
    glossary: file('medical-terms.json'), tips: file('tools/telegram/tips.json'),
    exercises: file('content/saek/supplementary-exercises.json'), seminars: file('functions/answer-grader/seminar-rubrics.json'),
    official: file('official_questions.json'), books: file('content/library/anatomy-books.json'), bank: file('content/saek/exam-bank.json'),
  };
}

/** One item of a pool as a Telegram post. */
export function render(entry, date, week, rotation) {
  switch (entry.kind) {
    case 'tip': return { date, topic: 'announcements', type: 'text', html: true,
      text: `💡 Συμβουλή της εβδομάδας\n\n<b>${escapeHtml(entry.t.title)}</b>\n${escapeHtml(entry.t.text)}\n\nΠηγή: ${escapeHtml(entry.t.source)}\n\n${tag('συμβουλή')}`,
      button: 'Άνοιγμα της εφαρμογής' };
    case 'study': return { date, topic: 'announcements', type: 'text', html: true,
      text: `📖 Πώς να διαβάζεις\n\n<b>${escapeHtml(entry.s.title)}</b>\n${escapeHtml(entry.s.text)}\n\nΠηγή: <a href="${escapeHtml(entry.source.url)}">${escapeHtml(entry.source.short)}</a>\n\n${tag('συμβουλή')}`,
      button: 'Πλάνο μελέτης', path: 'study-plan.html' };
    case 'erc': return { date, topic: 'quiz', type: 'quiz', question: `ERC 2025 · ${entry.e.question}`.slice(0, 300),
      options: entry.e.options, correct: entry.e.answer, explanation: entry.e.explanation };
    case 'term': {
      const t = entry.t, names = [t.en, ...(t.symbols || [])].filter(Boolean).map(escapeHtml).join(' · ');
      return { date, topic: 'announcements', type: 'text', html: true,
        text: `${pick(rotation.termIntros, week)}\n\n<b>${escapeHtml(t.term)}</b>${names ? ` (${names})` : ''}\n${escapeHtml(t.definition)}\n\n` +
          `Πηγή: ${link(t.source)}\nΌλοι οι όροι: αναζήτηση της εφαρμογής → Ιατρικό λεξικό.\n\n${tag('όρος')}`, button: 'Άνοιγμα της εφαρμογής' };
    }
    case 'seminar': {
      const [title, why, todo, avoid, next] = entry.s.unit;
      return { date, topic: 'announcements', type: 'text', html: true,
        text: `🫀 ${escapeHtml(entry.s.guidelines)} · ${escapeHtml(entry.s.seminar)}\n\n<b>${escapeHtml(title)}</b>\n${escapeHtml(why)}\n\n✅ ${escapeHtml(todo)}\n⛔ ${escapeHtml(avoid)}` +
          `${next ? `\n➡️ ${escapeHtml(next)}` : ''}\n\nΠηγή: ${link(entry.s.source)}\n\n${tag('οδηγός')}`, button: 'Αλγόριθμοι', path: 'algorithms.html' };
    }
    case 'eoppep': { const q = entry.q; return { date, topic: 'announcements', type: 'text', html: true,
      text: `🎓 Ερώτηση ΕΟΠΠΕΠ της εβδομάδας\n\n${escapeHtml(q.question)}\n\nΣκέψου την απάντηση και μετά πάτα για να τη δεις:\n` +
        `<tg-spoiler>${escapeHtml(q.answer)}</tg-spoiler>\n\nΕνδεικτική εκπαιδευτική απάντηση, όχι επίσημο λυσάρι. Πηγή: ${link(q.sourceUrl)}\n\n${tag('κουίζ')}`,
      button: 'Εξάσκηση ΕΟΠΠΕΠ', path: 'theory.html?mode=exam&section=practice' }; }
    case 'tool': return { date, topic: 'announcements', type: 'text',
      text: `🧰 Ήξερες ότι η εφαρμογή έχει…\n\n${entry.f.title}\n${entry.f.text}.\n\n${tag('οδηγός')}`, button: entry.f.title, path: entry.f.path };
    case 'book': { const b = entry.b, first = b.pages[0], last = b.pages[b.pages.length - 1];
      return { date, topic: 'announcements', type: 'text',
        text: `📘 Από το σχολικό βιβλίο\n\n${b.book}\n${b.chapter}, ${first.page === last.page ? `σελίδα ${first.page}` : `σελίδες ${first.page}–${last.page}`}\n\n` +
          `Λίγες σελίδες από το επίσημο βιβλίο του Υπουργείου Παιδείας (ebooks.edu.gr), για σταθερή βάση στην ανατομία και τη φυσιολογία.\n\n${tag('οδηγός')}`,
        button: `Άνοιγμα στη σελίδα ${first.page}`, url: `${b.pdf}#page=${first.pdfPage}` }; }
    case 'question': return { date, topic: 'general', type: 'text', text: `💬 Ερώτηση της εβδομάδας\n\n${entry.q}\n\n${tag('νέα')}` };
    case 'poll': return { date, topic: 'general', type: 'poll', silent: true, question: entry.p.question, options: entry.p.options };
    case 'chapter': { const c = entry.c; return { date, topic: 'announcements', type: 'text', silent: true,
      text: `📚 Κεφάλαιο της Κυριακής\n\n${c.course} (${c.semester}΄ εξάμηνο), κεφάλαιο ${c.chapter}\n${c.title}\n\nΔέκα λεπτά διάβασμα για να ξεκινήσει καλά η εβδομάδα.\n\n${tag('οδηγός')}`,
      button: 'Άνοιγμα του κεφαλαίου', path: c.href }; }
    case 'countdown': return { date, topic: 'announcements', type: 'text', text: entry.text };
    case 'theme': { const th = entry.theme; return { date, topic: 'announcements', type: 'text',
      text: `🗓 Θέμα εβδομάδας: ${th.title}\n\n${th.description}\n\nΟι ερωτήσεις και οι συμβουλές αυτής της εβδομάδας περιστρέφονται γύρω από αυτό το θέμα.\n\n${tag('νέα')}`,
      button: 'Άνοιγμα της εφαρμογής' }; }
  }
  return null;
}

/** The morning post of a date after rotation.start (Greek dates), one item further each week. */
export function rotationPost(date, rotation, pools) {
  if (!rotation || !pools || date < rotation.start) return null;
  const day = new Date(date + 'T12:00:00Z');
  const week = Math.floor((day - new Date(rotation.start + 'T12:00:00Z')) / (7 * 86400000));
  const pool = pools[day.getUTCDay()];
  return pool?.length ? render(pick(pool, week), date, week, rotation) : null;
}

/** Extra posts prepended on Mondays: weekly theme + EOPPEP countdown when configured. */
export function mondayExtras(date, rotation) {
  const day = new Date(date + 'T12:00:00Z');
  if (day.getUTCDay() !== 1) return [];
  const week = Math.floor((day - new Date(rotation.start + 'T12:00:00Z')) / (7 * 86400000));
  const extras = [];
  const theme = weeklyTheme(rotation, week);
  if (theme) { const p = render(theme, date, week, rotation); if (p) extras.push(p); }
  const countdown = eoppepCountdown(rotation, date);
  if (countdown) { const p = render(countdown, date, week, rotation); if (p) extras.push(p); }
  return extras;
}

/** The posts dated today, each checked against Telegram's limits before anything is sent. */
export function postsFor(date, posts) {
  return posts.filter(p => p.date === date);
}
export function checkPost(p) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) throw new Error('date must be YYYY-MM-DD');
  if (p.type === 'text') { if (!p.text || p.text.length > 4096) throw new Error(`${p.date}: text missing or over 4096`); return; }
  if (p.type === 'image') { if (!p.caption || p.caption.length > 1024) throw new Error(`${p.date}: image needs caption (max 1024)`); return; }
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
  let weeklyFailed = false;
  const step = async (what, run) => {
    if (!live) return console.log(`${what}: not sent (${dry ? 'dry run' : 'no secrets'})`);
    try { const out = await run(); console.log(`${what}: OK${out ? ' · ' + out : ''}`); }
    catch (e) { console.log(`${what}: ΔΕΝ έγινε · ${e.message}`); if (mode === 'weekly') weeklyFailed = true; }
  };

  if (mode === 'weekly') {
    const posts = file('tools/telegram/week-posts.json').posts;
    const date = process.env.WEEKLY_DATE || athensDate();
    const rotationForCountdown = file('tools/telegram/weekly-rotation.json');
    const statePath = join(ROOT, 'tools', 'telegram', 'countdown-state.json');
    const countdownState = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
    await step('countdown pin', () => updateCountdownPin(call, chat, rotationForCountdown.eoppepExamDate, date, countdownState, topics.examsAndPractical));
    writeFileSync(statePath, JSON.stringify(countdownState, null, 2) + '\n');

    const themePath = join(ROOT, 'tools', 'telegram', 'theme-state.json');
    const themeState = existsSync(themePath) ? JSON.parse(readFileSync(themePath, 'utf8')) : {};
    await step('theme pin', () => updateThemePin(call, chat, rotationForCountdown, weekFromStart(rotationForCountdown, date), themeState, topics.announcements));
    writeFileSync(themePath, JSON.stringify(themeState, null, 2) + '\n');
    let today = postsFor(date, posts);
    today.forEach(checkPost);
    if (!today.length) {
      const rotation = file('tools/telegram/weekly-rotation.json');
      const pools = weeklyPools(rotation, loadWeeklyData(file));
      const extras = mondayExtras(date, rotation);
      const rotated = rotationPost(date, rotation, pools);
      const rotatedList = [...extras, ...(rotated ? [rotated] : [])];
      rotatedList.forEach(checkPost);
      if (rotatedList.length) today = rotatedList;
    }
    if (!today.length) return console.log(`weekly: nothing for ${date}`);
    for (const p of today) {
      const where = { chat_id: chat, ...(p.topic && p.topic !== 'general' ? { message_thread_id: topics[p.topic] } : {}), disable_notification: Boolean(p.silent) };
      console.log(`--- weekly ${p.date} → ${p.topic}${p.silent ? ' (silent)' : ''} ---\n${p.text || p.question}`);
      if (p.type === 'text') {
        await step('weekly post', () => call('sendMessage', { ...where, text: p.text, link_preview_options: { is_disabled: true },
          ...(p.html ? { parse_mode: 'HTML' } : {}),
          ...(p.button ? { reply_markup: { inline_keyboard: [[{ text: p.button, url: p.url || SITE + (p.path || '') }]] } } : {}) }).then(() => ''));
      } else if (p.type === 'image') {
        const btn = p.button ? { reply_markup: { inline_keyboard: [[{ text: p.button, url: p.url || SITE + (p.path || '') }]] } } : {};
        if (p.image_url) {
          await step('weekly image', () => call('sendPhoto', { ...where, photo: p.image_url, caption: p.caption, ...btn }).then(() => ''));
        } else {
          await step('weekly image (text)', () => call('sendMessage', { ...where, text: p.caption, link_preview_options: { is_disabled: true }, ...btn }).then(() => ''));
        }
      } else {
        await step('weekly poll', () => call('sendPoll', { ...where, question: p.question, options: p.options.map(text => ({ text })),
          is_anonymous: true, ...(p.type === 'quiz' ? { type: 'quiz', correct_option_id: p.correct, explanation: p.explanation } : {}) }).then(() => ''));
      }
    }
    if (weeklyFailed) process.exit(1);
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
