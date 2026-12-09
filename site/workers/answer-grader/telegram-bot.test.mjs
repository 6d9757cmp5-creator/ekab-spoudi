// What the bot replies to a Telegram command, checked without any network call.
import assert from 'node:assert/strict';
import { commandReply, replyPayload, SITE } from './telegram-bot.mjs';

assert.equal(commandReply('/site'), 'Η εφαρμογή ΕΚΑΒ Σπουδή: ' + SITE);
assert.equal(commandReply('/quiz'), 'Εξάσκηση, με όλες τις ερωτήσεις: ' + SITE + 'practice.html');
assert.ok(commandReply('/help').length > 0);
assert.equal(commandReply('/site@ekab_spoudi_bot'), commandReply('/site'), 'the command still answers with its own @mention');
assert.equal(commandReply('/site@some_other_bot'), null, 'a command addressed to another bot is not this bot\'s to answer');
assert.equal(commandReply('/unknown'), null);
assert.equal(commandReply('γεια σου'), null, 'plain text is never answered');
assert.equal(commandReply(''), null);
assert.equal(commandReply(undefined), null);
assert.equal(commandReply('/site extra words'), null, 'a command is not a sentence that happens to start with one');

assert.equal(replyPayload({}), null);
assert.equal(replyPayload({ message: { text: 'γεια', chat: { id: 1 }, message_id: 2 } }), null);
assert.equal(replyPayload({ message: { text: '/site', chat: { id: 1 }, message_id: 2, from: { is_bot: true } } }), null,
  'a bot is never answered, even one that types a real command');

const plain = replyPayload({ message: { text: '/site', chat: { id: 1 }, message_id: 7 } });
assert.deepEqual(plain, { chat_id: 1, text: commandReply('/site'), reply_to_message_id: 7 });

const inTopic = replyPayload({
  message: { text: '/quiz', chat: { id: 1 }, message_id: 9, is_topic_message: true, message_thread_id: 6 },
});
assert.equal(inTopic.message_thread_id, 6, 'a command asked inside a topic is answered in the same topic');

console.log('telegram-bot: ok');
