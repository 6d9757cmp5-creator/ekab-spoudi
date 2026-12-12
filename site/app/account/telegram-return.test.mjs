import test from 'node:test';
import assert from 'node:assert/strict';
import { readTelegramResult, finishTelegramReturn } from './telegram-return.mjs';

globalThis.atob ??= s => Buffer.from(s, 'base64').toString('binary');
const encode = obj => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
const SIGNED = { id: 777, first_name: 'Μαρία', auth_date: 1700000000, hash: 'a'.repeat(64) };
const href = result => 'https://site.example/telegram-callback.html#tgAuthResult=' + result;

test('the signed login is read back out of the address fragment', () => {
  assert.deepEqual(readTelegramResult(href(encode(SIGNED))), SIGNED);
});

test('a missing or broken fragment gives nothing, and never throws', () => {
  for (const bad of ['https://site.example/x.html', href(''), href('!!!'), href(encode([1, 2])), href(encode({ id: 'x' })), 'not a url']) {
    assert.equal(readTelegramResult(bad), null);
  }
});

test('the fragment is scrubbed before anything is sent, and the session is confirmed', async () => {
  const order = [];
  const user = await finishTelegramReturn({
    href: href(encode(SIGNED)),
    clearAddress: value => { order.push('clear:' + value); },
    exchange: data => { order.push('exchange'); assert.equal(data.id, 777); return { userId: 'tg777', secret: 's' }; },
    createSession: ({ userId }) => { order.push('session:' + userId); },
    closeSession: () => { order.push('close'); },
    getUser: () => ({ $id: 'tg777' })
  });
  assert.equal(user.$id, 'tg777');
  assert.deepEqual(order, ['clear:https://site.example/telegram-callback.html', 'exchange', 'session:tg777']);
});

test('a bad fragment still scrubs the address, then fails without a network call', async () => {
  let cleared = null, called = false;
  await assert.rejects(finishTelegramReturn({
    href: href('!!!'), clearAddress: v => { cleared = v; },
    exchange: () => { called = true; }, createSession: () => {}, closeSession: () => {}, getUser: () => ({})
  }), /invalid-telegram-return/);
  assert.equal(cleared, 'https://site.example/telegram-callback.html');
  assert.equal(called, false);
});

test('a session for another user is refused', async () => {
  await assert.rejects(finishTelegramReturn({
    href: href(encode(SIGNED)), clearAddress: () => {},
    exchange: () => ({ userId: 'tg777', secret: 's' }), createSession: () => {}, closeSession: () => {}, getUser: () => ({ $id: 'tg999' })
  }), /session-not-confirmed/);
});

test('an account already signed in here is replaced by the Telegram one', async () => {
  const order = [];
  let first = true;
  const user = await finishTelegramReturn({
    href: href(encode(SIGNED)), clearAddress: () => {},
    exchange: () => ({ userId: 'tg777', secret: 's' }),
    createSession: () => {
      order.push('create');
      if (first) { first = false; const e = new Error('session exists'); e.type = 'user_session_already_exists'; throw e; }
    },
    closeSession: () => { order.push('close'); },
    getUser: () => ({ $id: 'tg777' })
  });
  assert.equal(user.$id, 'tg777');
  assert.deepEqual(order, ['create', 'close', 'create']);
});

test('any other session error is passed on, and the old session is left alone', async () => {
  let closed = false;
  await assert.rejects(finishTelegramReturn({
    href: href(encode(SIGNED)), clearAddress: () => {},
    exchange: () => ({ userId: 'tg777', secret: 's' }),
    createSession: () => { const e = new Error('rate limit'); e.type = 'general_rate_limit_exceeded'; throw e; },
    closeSession: () => { closed = true; }, getUser: () => ({ $id: 'tg777' })
  }), /rate limit/);
  assert.equal(closed, false);
});
