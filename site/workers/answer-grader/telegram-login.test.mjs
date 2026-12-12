import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { checkString, verifyTelegramLogin, appwriteUserId, displayName } from './telegram-login.mjs';

const TOKEN = '123456:TEST-TOKEN';
const sign = data => {
  const secret = createHash('sha256').update(TOKEN).digest();
  return createHmac('sha256', secret).update(checkString(data)).digest('hex');
};
const payload = (over = {}) => {
  const base = { id: 777, first_name: 'Μαρία', username: 'maria', auth_date: 1700000000, ...over };
  return { ...base, hash: sign(base) };
};
const NOW = 1700000000 * 1000;

test('the fields are joined the way Telegram signs them', () => {
  assert.equal(checkString({ b: 2, a: 1, hash: 'x' }), 'a=1\nb=2');
});

test('a real Telegram payload is accepted', async () => {
  assert.equal(await verifyTelegramLogin(payload(), TOKEN, { now: NOW }), true);
});

test('a changed field makes the signature fail', async () => {
  const data = payload();
  data.id = 778;
  assert.equal(await verifyTelegramLogin(data, TOKEN, { now: NOW }), false);
});

test('another bot token does not verify', async () => {
  assert.equal(await verifyTelegramLogin(payload(), '999:OTHER', { now: NOW }), false);
});

test('an old payload is refused, so a copied link cannot be replayed', async () => {
  assert.equal(await verifyTelegramLogin(payload(), TOKEN, { now: NOW + 3600 * 1000 }), false);
});

test('a payload dated in the future is refused', async () => {
  assert.equal(await verifyTelegramLogin(payload(), TOKEN, { now: NOW - 3600 * 1000 }), false);
});

test('junk input is refused and never throws', async () => {
  for (const bad of [null, undefined, {}, { hash: 'zz' }, { id: 1, auth_date: 'x', hash: 'a'.repeat(64) }]) {
    assert.equal(await verifyTelegramLogin(bad, TOKEN, { now: NOW }), false);
  }
  assert.equal(await verifyTelegramLogin(payload(), '', { now: NOW }), false);
});

test('the Appwrite user id is stable and holds no other characters', () => {
  assert.equal(appwriteUserId(777), 'tg777');
  assert.equal(appwriteUserId('7 7 7'), 'tg777');
});

test('the shown name comes from Telegram, and there is always one', () => {
  assert.equal(displayName({ first_name: 'Μαρία', last_name: 'Κ' }), 'Μαρία Κ');
  assert.equal(displayName({ username: 'maria' }), 'maria');
  assert.equal(displayName({}), 'Χρήστης Telegram');
});
