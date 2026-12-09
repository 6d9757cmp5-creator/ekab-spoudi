/* What goes to the channel is checked here before anything is sent.

   Run: node --test tools/telegram/post.test.mjs
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  isoWeek, announceText, changesText, tipText, quizPool, quizOfDay, LIMITS, SITE,
} from './post.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => JSON.parse(readFileSync(join(ROOT, ...f.split('/')), 'utf8'));
const tips = read('tools/telegram/tips.json');
const version = read('version.json');
const bank = read('content/saek/exam-bank.json');
const mcq = read('content/saek/exam-mcq.json');

test('every tip has a title and a text, without emoji or capitals', () => {
  assert.ok(tips.length >= 4, 'fewer than four tips means the rotation repeats within a month');
  for (const tip of tips) {
    assert.ok(String(tip.title).trim().length > 0, 'a tip with no title');
    assert.ok(String(tip.text).trim().length > 20, `tip "${tip.title}" is too short to be useful`);
    assert.ok(!/\p{Extended_Pictographic}/u.test(`${tip.title} ${tip.text}`), `emoji in "${tip.title}"`);
    assert.ok(!/\b[Α-ΩΆΈΉΊΌΎΏ]{4,}\b/u.test(tip.title), `capitals in "${tip.title}"`);
  }
  for (let week = 1; week <= 53; week++) assert.ok(tipText(tips, week).length <= LIMITS.text);
});

test('isoWeek answers a week between 1 and 53', () => {
  for (const day of ['2026-01-01', '2026-06-15', '2026-12-31', '2027-01-04']) {
    const week = isoWeek(new Date(`${day}T12:00:00Z`));
    assert.ok(week >= 1 && week <= 53, `${day} gave week ${week}`);
  }
});

test('a new announce is a post, once', () => {
  assert.ok(announceText({ announce: 'Νέα ενότητα.' }, { announce: '' }).includes('Νέα ενότητα.'));
  assert.equal(announceText({ announce: 'Νέα ενότητα.' }, { announce: 'Νέα ενότητα.' }), '',
    'the same announce went out again because only the version moved');
  assert.equal(announceText({ announce: '  ' }, {}), '');
  const a = String(version.announce || '');
  assert.ok(a.length <= 600 && !/\p{Extended_Pictographic}/u.test(a), 'the current announce is long or has emoji');
});

test('small changes are a short comment, without version numbers, and only what is new', () => {
  const before = { notes: '1.0.1 — Παλιά αλλαγή.' };
  const now = { notes: '1.0.1 — Παλιά αλλαγή.\n1.0.2 — Νέο κουμπί στο μενού. Και μια δεύτερη πρόταση.' };
  assert.equal(changesText(now, before), 'Μικρές αλλαγές:\n- Νέο κουμπί στο μενού');
  assert.equal(changesText(before, before), '');
  assert.equal(changesText(now, null), '', 'without the previous file nothing can be called new');
});

test('the quiz pool fits Telegram and every day lands on a real question', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  assert.ok(pool.length >= 100, `only ${pool.length} questions fit, the rotation would repeat too soon`);
  const seen = new Set();
  for (let day = 20000; day < 20000 + pool.length; day++) {
    const q = quizOfDay(pool, day);
    seen.add(q.id);
    assert.ok(q.question.length <= LIMITS.question);
    assert.ok(q.options.length >= 2 && q.options.length <= 10);
    assert.ok(q.options.every(o => o.length <= LIMITS.option));
    assert.equal(new Set(q.options).size, q.options.length, `${q.id}: two options read the same`);
    assert.equal(q.options[q.correct], pool.find(i => i.id === q.id).answer, `${q.id}: the marked answer is not the bank's answer`);
    assert.ok(q.explanation.length <= LIMITS.explanation);
    assert.ok(q.href.startsWith(SITE));
  }
  assert.equal(seen.size, pool.length, 'some questions never come up');
});

test('the correct answer does not always sit in the same place', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const places = new Set(Array.from({ length: 30 }, (_, d) => quizOfDay(pool, 20000 + d).correct));
  assert.ok(places.size >= 3);
});
