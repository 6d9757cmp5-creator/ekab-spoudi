import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './src/index.js';

/* The webhook must answer 200 even when the lexicon cannot be fetched: Telegram retries anything else,
   and a throw here is what silently stopped every command once before. */
test('the telegram webhook answers and never throws on a command update', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push(String(url));
    if (String(url).includes('medical-lexicon.json')) return new Response(JSON.stringify({ items: [{ en: 'hypotension', el: ['υπόταση'] }] }), { status: 200 });
    return new Response('{"ok":true}', { status: 200 });
  };
  try {
    const env = { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't' };
    const body = { message: { message_id: 1, chat: { id: -100 }, from: { id: 5, is_bot: false }, text: '/oros υπόταση' } };
    const res = await worker.fetch(new Request('https://w.dev/telegram-bot', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
      body: JSON.stringify(body),
    }), env);
    assert.equal(res.status, 200, 'Telegram must get a 200, or it keeps retrying');
    assert.ok(calls.some(u => u.includes('medical-lexicon.json')), 'the lexicon was consulted');
    assert.ok(calls.some(u => u.includes('/sendMessage')), 'an answer was sent');
  } finally { globalThis.fetch = realFetch; }
});

test('an inline search is answered to that one person, and nothing is posted to a chat', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    calls.push(String(url));
    if (String(url).includes('medical-lexicon.json')) return new Response(JSON.stringify({ items: [{ en: 'epidemic', el: ['επιδημία'] }] }), { status: 200 });
    return new Response('{"ok":true}', { status: 200 });
  };
  try {
    const env = { TELEGRAM_WEBHOOK_SECRET: 's'.repeat(16), TELEGRAM_BOT_TOKEN: 't' };
    const res = await worker.fetch(new Request('https://w.dev/telegram-bot', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 's'.repeat(16) },
      body: JSON.stringify({ inline_query: { id: '9', query: 'επιδημία', from: { id: 5 } } }),
    }), env);
    assert.equal(res.status, 200);
    assert.ok(calls.some(u => u.includes('/answerInlineQuery')), 'the person gets their own results');
    assert.ok(!calls.some(u => u.includes('/sendMessage')), 'nothing is sent into any chat');
  } finally { globalThis.fetch = realFetch; }
});
