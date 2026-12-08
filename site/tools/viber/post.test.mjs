/* The text is checked before anything reaches the community, because a post cannot be edited or
   deleted through the Viber API: what goes out, stays out.

   Run: node --test tools/viber/post.test.mjs
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isoWeek, updateText, tipText, weeklyChanges, DIGEST_MAX } from './post.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tips = JSON.parse(readFileSync(join(ROOT, 'tools', 'viber', 'tips.json'), 'utf8'));
const version = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8'));

test('every tip has a title and a text, and none is empty', () => {
  assert.ok(tips.length >= 4, 'fewer than four tips means the rotation repeats within a month');
  for (const tip of tips) {
    assert.equal(typeof tip.title, 'string');
    assert.equal(typeof tip.text, 'string');
    assert.ok(tip.title.trim().length > 0, 'a tip with no title');
    assert.ok(tip.text.trim().length > 20, `tip "${tip.title}" is too short to be useful`);
  }
});

test('no tip carries an emoji or shouts in capitals, as the design rules forbid both', () => {
  for (const tip of tips) {
    const whole = `${tip.title} ${tip.text}`;
    assert.ok(!/\p{Extended_Pictographic}/u.test(whole), `emoji in "${tip.title}"`);
    assert.ok(!/\b[Α-ΩΆΈΉΊΌΎΏ]{4,}\b/u.test(tip.title), `capitals in "${tip.title}"`);
  }
});

test('the week decides one tip, and every week lands on a real one', () => {
  for (let week = 1; week <= 53; week++) {
    const text = tipText(tips, week);
    assert.ok(text.length > 0);
    assert.ok(text.length <= 7000, 'over the Viber text limit');
    assert.ok(text.includes('github.io/ekab-spoudi'), 'a post without the link to the app');
  }
});

test('isoWeek answers a week between 1 and 53', () => {
  for (const day of ['2026-01-01', '2026-06-15', '2026-12-31', '2027-01-04']) {
    const week = isoWeek(new Date(`${day}T12:00:00Z`));
    assert.ok(week >= 1 && week <= 53, `${day} gave week ${week}`);
  }
});

test('a big change goes out once, in the words of the announce field', () => {
  const text = updateText({ version: '2.0.0', notes: '2.0.0 — μετακίνηση', announce: 'Νέα ενότητα.' });
  assert.ok(text.includes('Νέα ενότητα.'));
  assert.ok(!text.includes('μετακίνηση'), 'the developer note leaked into the group');
  assert.ok(text.includes('github.io/ekab-spoudi'), 'a post without the link to the app');
  assert.ok(text.length <= 7000, 'over the Viber text limit');
});

test('a release without a new announce posts nothing', () => {
  assert.equal(updateText({ version: '2.0.1', notes: '2.0.1 — διόρθωση' }), '');
  const same = { announce: 'Νέα ενότητα.' };
  assert.equal(updateText({ version: '2.0.2', ...same }, { version: '2.0.1', ...same }), '',
    'the same announce was sent again because only the version moved');
});

test('the current announce, if any, is short and plain', () => {
  const a = String(version.announce || '');
  assert.ok(a.length <= 600, 'an announce longer than a phone screen');
  assert.ok(!/\p{Extended_Pictographic}/u.test(a), 'emoji in the announce');
});

test('nothing is posted when there is no note', () => {
  assert.equal(updateText({ version: '1.0.0', notes: '' }), '');
  assert.equal(updateText({ version: '1.0.0', announce: '   ' }), '');
  assert.equal(tipText([]), '');
});

test('the Monday list carries only the new small changes, short and without version numbers', () => {
  const then = { notes: '1.0.1 — Παλιά αλλαγή.' };
  const now = { notes: '1.0.1 — Παλιά αλλαγή.\n1.0.2 — Νέο κουμπί στο μενού. Και μια δεύτερη πρόταση.' };
  assert.deepEqual(weeklyChanges(now, then), ['Νέο κουμπί στο μενού']);
  const text = tipText(tips, 1, weeklyChanges(now, then));
  assert.ok(text.includes('Μικρές αλλαγές της εβδομάδας'));
  assert.ok(!text.includes('1.0.2'), 'a version number reached the group');
  assert.ok(text.trim().endsWith('github.io/ekab-spoudi/'), 'the link is no longer last');
});

test('a quiet week adds nothing, and a busy one stops at the limit', () => {
  assert.ok(!tipText(tips, 1, []).includes('Μικρές αλλαγές'));
  const many = { notes: Array.from({ length: 20 }, (_, i) => `1.0.${i} — Αλλαγή ${i}.`).join('\n') };
  assert.equal(weeklyChanges(many, { notes: '' }).length, DIGEST_MAX);
});
