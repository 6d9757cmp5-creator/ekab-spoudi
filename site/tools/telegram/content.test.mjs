/* The counted content lines are checked here: a number that goes to the channel is measured, never guessed.

   Run: node --test tools/telegram/content.test.mjs
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { countIn, contentText } from './post.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const watch = JSON.parse(readFileSync(join(ROOT, 'tools', 'telegram', 'content-watch.json'), 'utf8'));

test('counting a watched file follows the rule it declares', () => {
  for (const item of watch.items) {
    const json = JSON.parse(readFileSync(join(ROOT, ...item.file.split('/')), 'utf8'));
    assert.ok(countIn(json, item.count) > 0, `${item.file}: counted nothing with rule "${item.count}"`);
    assert.ok(item.one && item.many, `${item.file}: missing a singular or plural name`);
  }
});

test('a file that cannot be read is never announced as new', () => {
  const unreadable = () => undefined;
  assert.equal(contentText(watch, f => JSON.parse(readFileSync(join(ROOT, ...f.split('/')), 'utf8')), unreadable), '');
});

test('a file that is new in the commit has all of it announced, counted', () => {
  const brandNew = () => null;
  const text = contentText(watch, () => [1, 2, 3], brandNew);
  assert.match(text, /Προστέθηκαν 3 /);
  assert.match(text, /σύνολο 3\./);
});

test('one added item is announced in the singular', () => {
  const text = contentText({ items: [{ file: 'x', count: 'length', one: 'συμβουλή', many: 'συμβουλές', href: '' }] },
    () => [1], () => null);
  assert.match(text, /Προστέθηκε 1 συμβουλή, σύνολο 1\./);
});
