/* The few commands the bot answers in the ΕΚΑΒ Σπουδή Telegram group: /site, /quiz, /help. Registered once
   in Telegram's own command menu (node tools/telegram/post.mjs commands --dry-run, then without --dry-run),
   answered here. The reply text is fixed and hand-written — nothing here generates content, same rule as
   site/tools/telegram/post.mjs.

   Kept apart from src/index.js so the command → reply mapping can be tested without a network call: see
   telegram-bot.test.mjs. The Worker's fetch handler wires this into the /telegram-bot webhook path. */

export const SITE = 'https://6d9757cmp5-creator.github.io/ekab-spoudi/';

const REPLIES = Object.freeze({
  site: 'Η εφαρμογή ΕΚΑΒ Σπουδή: ' + SITE,
  quiz: 'Εξάσκηση, με όλες τις ερωτήσεις: ' + SITE + 'practice.html',
  help: 'Ανακοινώσεις: νέα της εφαρμογής. Ερώτηση της ημέρας: το καθημερινό κουίζ. Απορίες: ό,τι δεν ' +
    'κατάλαβες. Εξετάσεις / Πρακτικές: ημερομηνίες εξετάσεων. Γενικά: όλα τα υπόλοιπα.',
});

/** The reply text for a Telegram text message, or null for anything this bot does not answer: no text,
    text that is not one of the three fixed commands, or a command addressed (with @name) to another bot
    in the same group. */
export function commandReply(text) {
  const match = /^\/([a-z_]+)(?:@(\w+))?$/i.exec(String(text || '').trim());
  if (!match) return null;
  if (match[2] && match[2].toLowerCase() !== 'ekab_spoudi_bot') return null;
  return REPLIES[match[1].toLowerCase()] || null;
}

/** The sendMessage body for a Telegram update, or null when there is nothing to answer: no message, no
    matching command, or a message Telegram marks as itself coming from a bot (never answer a bot). */
export function replyPayload(update) {
  const message = update && update.message;
  if (!message || (message.from && message.from.is_bot)) return null;
  const text = commandReply(message.text);
  if (!text) return null;
  const payload = { chat_id: message.chat.id, text, reply_to_message_id: message.message_id };
  if (message.is_topic_message && message.message_thread_id) payload.message_thread_id = message.message_thread_id;
  return payload;
}
