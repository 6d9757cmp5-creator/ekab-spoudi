/* The few commands the bot answers in the ΕΚΑΒ Σπουδή Telegram group: /site, /quiz, /help. Registered once
   in Telegram's own command menu (node tools/telegram/post.mjs commands --dry-run, then without --dry-run),
   answered here. The reply text is fixed and hand-written — nothing here generates content, same rule as
   site/tools/telegram/post.mjs.

   Also handles new_chat_members: sends a welcome message to new users.

   Kept apart from src/index.js so the command → reply mapping can be tested without a network call: see
   telegram-bot.test.mjs. The Worker's fetch handler wires this into the /telegram-bot webhook path. */

export const SITE = 'https://6d9757cmp5-creator.github.io/ekab-spoudi/';

const REPLIES = Object.freeze({
  site: `Βέβαια! Η εφαρμογή είναι εδώ: ${SITE}\nΈχει ερωτήσεις ΣΑΕΚ και εξάσκηση. Είναι δωρεάν, χωρίς διαφημίσεις.`,
  quiz: `Ωραία ιδέα. Μπορείς να εξασκηθείς εδώ: ${SITE}practice.html\nΥπάρχουν κουίζ και προσομοιώσεις ΕΟΠΠΕΠ.`,
  help: 'Τα βασικά, για να βρίσκεις γρήγορα ό,τι θες:\n' +
    '📣 Ανακοινώσεις: νέα και η συμβουλή της εβδομάδας\n' +
    '🧠 Ερώτηση της ημέρας: το κουίζ του απογεύματος\n' +
    '💬 Απορίες: ρώτα ό,τι δεν κατάλαβες\n' +
    '📅 Εξετάσεις / Πρακτικές: ημερομηνίες και ωράρια\n' +
    '🏠 Γενικά: γνωριμίες και ομάδες μελέτης\n\n' +
    'Γράψε /oros και μια λέξη για τη μετάφραση ενός ιατρικού όρου.\n' +
    'Αν κάτι δεν δουλεύει στην εφαρμογή, γράψε μας. Το διαβάζουμε.',
  exams: 'Οι ημερομηνίες εξετάσεων ΕΟΠΠΕΠ ανακοινώνονται από τον επίσημο φορέα. Θα τις βρεις στις Εξετάσεις / Πρακτικές, όταν επιβεβαιωθούν.',
  ask: 'Για να πάρεις γρήγορη απάντηση, γράψε στις Απορίες:\n' +
    '1. Τι ακριβώς δεν κατάλαβες\n' +
    '2. Ποιο κεφάλαιο ή ποια ερώτηση είναι\n' +
    '3. Τι έχεις ήδη σκεφτεί\n\n' +
    'Μην στέλνεις προσωπικά δεδομένα ή κωδικούς.',
});

/** The reply text for a Telegram text message, or null for anything this bot does not answer: no text,
    text that is not one of the three fixed commands, or a command addressed (with @name) to another bot
    in the same group. Pass the sender's numeric user_id for /myid (DM only). */
export function commandReply(text, userId) {
  const match = /^\/([a-z_]+)(?:@(\w+))?$/i.exec(String(text || '').trim());
  if (!match) return null;
  if (match[2] && match[2].toLowerCase() !== 'ekab_spoudi_bot') return null;
  const cmd = match[1].toLowerCase();
  if (cmd === 'myid' || cmd === 'start') return userId ? `Το Telegram user ID σου είναι: ${userId}` : null;
  return REPLIES[cmd] || null;
}

/** The term asked for with /oros (or /όρος), or null when the message is not that command. An empty
    argument still returns '' so the bot can explain how to use it, rather than ignoring the student. */
export function termQuery(text) {
  const match = /^\/(oros|όρος)(?:@(\w+))?(?:\s+([\s\S]{1,80}))?$/iu.exec(String(text || '').trim());
  if (!match) return null;
  if (match[2] && match[2].toLowerCase() !== 'ekab_spoudi_bot') return null;
  return (match[3] || '').trim();
}

/** The sendMessage body for a Telegram update, or null when there is nothing to answer: no message, no
    matching command, or a message Telegram marks as itself coming from a bot (never answer a bot). */
export const GROUP_ANONYMOUS_BOT_ID = 1087968824;

export function replyPayload(update) {
  const message = update && update.message;
  if (!message) return null;
  // Telegram marks a message sent in the group's anonymous-admin mode as coming from a bot
  // (GroupAnonymousBot). Those are people's commands, so they are answered. Other bots are not.
  const sender = message.from;
  if (sender && sender.is_bot && sender.id !== GROUP_ANONYMOUS_BOT_ID) return null;
  const userId = message.from && message.from.id;
  const text = commandReply(message.text, userId);
  if (!text) return null;
  const payload = { chat_id: message.chat.id, text, reply_to_message_id: message.message_id };
  if (message.is_topic_message && message.message_thread_id) payload.message_thread_id = message.message_thread_id;
  return payload;
}

/** The sendMessage body for a new_chat_members service message, or null for anything else.
    Greets human newcomers by first name; skips bots joining the group. */
export function welcomePayload(update) {
  const message = update && update.message;
  if (!message || !Array.isArray(message.new_chat_members)) return null;
  const humans = message.new_chat_members.filter(m => !m.is_bot);
  if (!humans.length) return null;
  const plural = humans.length > 1;
  const names = humans.map(u => u.first_name).join(', ');
  const text =
    `Καλώς ήρθ${plural ? 'ατε' : 'ες'}, ${names}! 😊\n\n` +
    `Χαίρομαι που μπήκες. Εδώ διαβάζουμε μαζί για τις εξετάσεις ΣΑΕΚ και ΕΟΠΠΕΠ. ` +
    `Ρώτα ό,τι θες, σε όποιο topic ταιριάζει.\n\n` +
    `Η εφαρμογή είναι εδώ: ${SITE}\n` +
    `Για να δεις τα topics, γράψε /help.`;
  const payload = { chat_id: message.chat.id, text };
  if (message.is_topic_message && message.message_thread_id) payload.message_thread_id = message.message_thread_id;
  return payload;
}

/* Moderation, kept to the rules of the group that a bot can judge from the text alone (rule 3 of the
   group's rules: no ads and no unrelated links). A match is deleted and counted per person. The first
   offence gets a short warning, the second a 10-minute mute, the third and later a 24-hour mute. The bot
   never bans. A person who is muted can be unmuted by an admin at any time. */
const WORD = (words) => new RegExp('(?<!\\p{L})(?:' + words.join('|') + ')(?!\\p{L})', 'iu');

export const SPAM_PATTERNS = Object.freeze([
  /(?:^|[\s/])t\.me\/\+/i,                 // invite link to another Telegram group
  /t\.me\/joinchat\//i,
  /telegram\.me\/\+/i,
  /(?:^|[\s/.])(?:bit\.ly|tinyurl\.com|cutt\.ly|rebrand\.ly)\//i, // link shorteners, common in spam
  WORD(['casino', 'καζίνο', 'online casino', 'bet365', '1xbet', 'στοίχημα', 'στοιχηματ\\p{L}*', 'ποντάρ\\p{L}*',
    'crypto', 'κρυπτονόμισμ\\p{L}*', 'bitcoin', 'usdt', 'forex', 'airdrop', 'free spins', 'δωρεάν spins',
    'work from home', 'δάνειο χωρίς', 'γρήγορο δάνειο', 'εύκολα χρήματα', 'γρήγορα χρήματα', 'δωρεάν iphone',
    'δωρεάν premium', 'κέρδη χωρίς', 'κέρδος χωρίς', 'γίνε πλούσιος', 'porn', 'πορνό']),
]);

/** The deleteMessage body for a message that breaks the group's rules, or null for anything else. */
export function moderationAction(update) {
  const message = update && update.message;
  if (!message || typeof message.text !== 'string') return null;
  const sender = message.from;
  // Bots and the group's anonymous-admin sender are never moderated: they are the group's own posts.
  if (sender && sender.is_bot) return null;
  if (!SPAM_PATTERNS.some(re => re.test(message.text))) return null;
  return { chat_id: message.chat.id, message_id: message.message_id, user_id: sender && sender.id };
}

/** What happens on the nth offence (1 = first): a warning, then a 10-minute mute, then a 24-hour mute. */
export function penaltyFor(strikes) {
  if (strikes <= 1) return { kind: 'warn' };
  if (strikes === 2) return { kind: 'mute', seconds: 600 };
  // More than 366 days from now, Telegram keeps the member muted until an admin unmutes them.
  return { kind: 'mute', seconds: 400 * 86400 };
}

export const WARNING = 'Το μήνυμα αφαιρέθηκε, γιατί έχει διαφήμιση ή άσχετο link. Οι κανόνες της ομάδας ισχύουν για όλους. Την επόμενη φορά θα σιγαστείς για λίγο.';

/** The deleteMessage body for a command typed in the group (/site, /help, ...), once the bot has answered it,
    so the group shows the answer and not the command. Null in a private chat or for anything else. */
export function commandToTidy(update) {
  const message = update && update.message;
  if (!message || !message.chat || message.chat.type === 'private') return null;
  if (!message.from || message.from.is_bot) return null;
  if (!commandReply(message.text, message.from.id)) return null;
  return { chat_id: message.chat.id, message_id: message.message_id };
}

/* Term lookup. The lexicon is English→Greek, so a student can ask either way: the English term they met
   in a book, or the Greek one they want the English for. Accents and case are ignored, because nobody
   types a medical term with the right tonos on a phone. */
export const TERM_LIMIT = 6;

/** Strips accents and case so "Υπόταση", "υποταση" and "ΥΠΟΤΑΣΗ" all match. */
export function foldTerm(text) {
  return String(text ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Looks a term up both ways. Exact matches come first, then terms that start with it, then the rest. */
export function findTerms(items, query, limit = TERM_LIMIT) {
  const q = foldTerm(query);
  if (q.length < 2 || !Array.isArray(items)) return [];
  const score = entry => {
    const all = [entry.en, ...(Array.isArray(entry.el) ? entry.el : [entry.el])].filter(Boolean).map(foldTerm);
    if (all.includes(q)) return 0;
    if (all.some(t => t.startsWith(q))) return 1;
    if (all.some(t => t.includes(q))) return 2;
    return 3;
  };
  return items
    .map(entry => ({ entry, rank: score(entry) }))
    .filter(x => x.rank < 3)
    .sort((a, b) => a.rank - b.rank || a.entry.en.localeCompare(b.entry.en))
    .slice(0, limit)
    .map(x => x.entry);
}

/** What the bot says back. It never guesses a translation the lexicon does not have. */
export function termReply(items, query) {
  if (foldTerm(query).length < 2) return 'Γράψε τον όρο μετά την εντολή, π.χ. /oros υπόταση';
  const found = findTerms(items, query);
  if (!found.length) return `Δεν βρήκα τον όρο «${query}» στο λεξικό της εφαρμογής. Δοκίμασε άλλη γραφή ή τον αγγλικό όρο.`;
  const lines = found.map(e => `• ${e.en} — ${(Array.isArray(e.el) ? e.el : [e.el]).join(', ')}`);
  return `Όροι για «${query}»:\n${lines.join('\n')}\n\nΑπό το λεξικό της εφαρμογής. Δεν είναι κλινική οδηγία.`;
}

/* Inline mode: a student types @ekab_spoudi_bot and a word in any chat, picks a term, and only then is
   anything posted. Nothing reaches a group unless the student chooses it, so no chat is filled up. */
export const INLINE_CACHE_SECONDS = 300;

/** The answerInlineQuery results for a term search, or the help entry when nothing was typed yet. */
export function inlineResults(items, query, limit = TERM_LIMIT) {
  const asked = String(query ?? '').trim();
  if (foldTerm(asked).length < 2) return [{
    type: 'article',
    id: 'how',
    title: 'Γράψε μια ιατρική λέξη',
    description: 'Ελληνικά ή αγγλικά, π.χ. επιδημία ή epidemic.',
    input_message_content: { message_text: 'Γράψε @ekab_spoudi_bot και μια ιατρική λέξη για τη μετάφρασή της.' },
  }];
  const found = findTerms(items, asked, limit);
  if (!found.length) return [{
    type: 'article',
    id: 'none',
    title: `Δεν βρέθηκε «${asked}»`,
    description: 'Δοκίμασε άλλη γραφή ή τον αγγλικό όρο.',
    input_message_content: { message_text: `Ο όρος «${asked}» δεν είναι στο λεξικό της ΕΚΑΒ Σπουδή.` },
  }];
  return found.map((entry, i) => {
    const greek = (Array.isArray(entry.el) ? entry.el : [entry.el]).filter(Boolean).join(', ');
    return {
      type: 'article',
      id: String(i) + '-' + entry.en.slice(0, 48),
      title: `${entry.en} — ${greek}`.slice(0, 120),
      description: 'Από το λεξικό της ΕΚΑΒ Σπουδή',
      input_message_content: { message_text: `${entry.en} — ${greek}\n\nΑπό το λεξικό της ΕΚΑΒ Σπουδή. Δεν είναι κλινική οδηγία.` },
    };
  });
}
