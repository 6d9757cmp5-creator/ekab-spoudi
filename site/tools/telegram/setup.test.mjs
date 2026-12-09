import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DESCRIPTION, WELCOME, TOPIC_ICONS, INVITE_LINKS, pickIcon, athensDate, postsFor, checkPost } from './setup.mjs';

const week = JSON.parse(readFileSync(new URL('./week-posts.json', import.meta.url), 'utf8'));
const topics = JSON.parse(readFileSync(new URL('./topics.json', import.meta.url), 'utf8'));

test('group text fits Telegram limits', () => {
  assert.ok(DESCRIPTION.length <= 255, 'description over 255');
  assert.ok(WELCOME.length <= 4096, 'welcome over 4096');
  for (const name of INVITE_LINKS) assert.ok(name.length <= 32, `invite link name over 32: ${name}`);
  for (const key of Object.keys(TOPIC_ICONS)) assert.ok(topics[key], `no topic number for ${key}`);
});

test('the welcome keeps the rule that protects patients', () => {
  assert.match(WELCOME, /Χωρίς στοιχεία ασθενών/);
  assert.match(WELCOME, /επίσημα πρωτόκολλα του ΕΚΑΒ/);
});

test('every hand-written post is valid, dated once and goes to a known topic', () => {
  week.posts.forEach(checkPost);
  const dates = week.posts.map(p => p.date);
  assert.equal(new Set(dates).size, dates.length);
  for (const p of week.posts) assert.ok(p.topic === 'general' || topics[p.topic], `unknown topic ${p.topic}`);
});

test('the quiz answer is the ΣΑΕΚ bank answer', () => {
  const bank = JSON.parse(readFileSync(new URL('../../content/saek/exam-bank.json', import.meta.url), 'utf8'));
  const item = (bank.items || bank).find(x => x.id === 'saek-02-3');
  const quiz = week.posts.find(p => p.type === 'quiz');
  assert.equal(quiz.options[quiz.correct], item.answer);
});

test('icons are picked by emoji, ignoring the variation selector', () => {
  const stickers = [{ emoji: '❓', custom_emoji_id: '1' }, { emoji: '🧠', custom_emoji_id: '2' }, { emoji: '❗', custom_emoji_id: '3' }];
  assert.equal(pickIcon(stickers, ['🧠', '❓']), '2');
  assert.equal(pickIcon(stickers, ['❗️']), '3');
  assert.equal(pickIcon(stickers, ['📣']), null);
});

test('posts go out on their own Greek date', () => {
  assert.equal(athensDate(new Date('2026-12-15T22:30:00Z')), '2026-12-16');
  assert.equal(postsFor('2026-12-16', week.posts).length, 1);
  assert.equal(postsFor('2026-12-12', week.posts).length, 0);
});
