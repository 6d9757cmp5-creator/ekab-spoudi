/* The few commands the bot answers in the ΕΚΑΒ Σπουδή Telegram group: /site, /quiz, /help. Registered once
   in Telegram's own command menu (node tools/telegram/post.mjs commands --dry-run, then without --dry-run),
   answered here. The reply text is fixed and hand-written — nothing here generates content, same rule as
   site/tools/telegram/post.mjs.

   Also handles new_chat_members: sends a welcome message to new users.

   Kept apart from src/index.js so the command → reply mapping can be tested without a network call: see
   telegram-bot.test.mjs. The Worker's fetch handler wires this into the /telegram-bot webhook path. */

export const SITE = 'https://6d9757cmp5-creator.github.io/ekab-spoudi/';

const REPLIES = Object.freeze({
  site: `Βέβαια! Η εφαρμογή είναι εδώ: ${SITE}\nΈχει ερωτήσεις ΣΑΕΚ, flashcards και εξάσκηση. Είναι δωρεάν, χωρίς διαφημίσεις.`,
  quiz: `Ωραία ιδέα. Μπορείς να εξασκηθείς εδώ: ${SITE}practice.html\nΥπάρχουν κουίζ και προσομοιώσεις ΕΟΠΠΕΠ.`,
  help: 'Τα βασικά, για να βρίσκεις γρήγορα ό,τι θες:\n' +
    '📣 Ανακοινώσεις: νέα και η συμβουλή της εβδομάδας\n' +
    '🧠 Ερώτηση της ημέρας: το κουίζ του απογεύματος\n' +
    '💬 Απορίες: ρώτα ό,τι δεν κατάλαβες\n' +
    '📅 Εξετάσεις / Πρακτικές: ημερομηνίες και ωράρια\n' +
    '🏠 Γενικά: γνωριμίες και ομάδες μελέτης\n\n' +
    'Αν κάτι δεν δουλεύει στην εφαρμογή, γράψε μας. Το διαβάζουμε.',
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
   group's rules: no ads and no unrelated links). It only deletes; it never bans, warns or mutes, so a
   wrong match costs one message and a person can repeat it. Every deletion is logged by the Worker. */
export const SPAM_PATTERNS = Object.freeze([
  /(?:^|[\s/])t\.me\/\+/i,                 // invite link to another Telegram group
  /t\.me\/joinchat\//i,
  /telegram\.me\/\+/i,
  /\b(?:bit\.ly|tinyurl\.com|cutt\.ly|rebrand\.ly)\//i, // link shorteners, used by spam
  /\b(?:casino|καζίνο|bet365|crypto|forex|airdrop|κέρδη χωρίς)\b/i,
]);

/** The deleteMessage body for a message that breaks the group's rules, or null for anything else. */
export function moderationAction(update) {
  const message = update && update.message;
  if (!message || typeof message.text !== 'string') return null;
  const sender = message.from;
  // Bots and the group's anonymous-admin sender are never moderated: they are the group's own posts.
  if (sender && sender.is_bot) return null;
  if (!SPAM_PATTERNS.some(re => re.test(message.text))) return null;
  return { chat_id: message.chat.id, message_id: message.message_id };
}
