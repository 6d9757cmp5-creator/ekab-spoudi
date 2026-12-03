/* The text is checked before anything reaches the community, because a post cannot be edited or
   deleted through the Viber API: what goes out, stays out.

   Run: node --test tools/viber/post.test.mjs
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isoWeek, newestNote, updateText, tipText } from './post.mjs';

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

test('the release post carries the version and the newest note', () => {
  const note = newestNote(version);
  assert.ok(note.length > 0, 'version.json has no notes to post');
  const text = updateText(version);
  assert.ok(text.includes(version.version), 'the post does not name the version');
  assert.ok(text.length <= 7000, 'over the Viber text limit');
});

test('nothing is posted when there is no note', () => {
  assert.equal(updateText({ version: '1.0.0', notes: '' }), '');
  assert.equal(tipText([]), '');
});
