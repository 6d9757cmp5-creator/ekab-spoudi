/* The answers the group gets are checked here, because a Viber post cannot be edited or deleted.

   Run: node --test tools/viber/faq.test.mjs
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { countIn, contentText } from './post.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const faq = JSON.parse(readFileSync(join(ROOT, 'services', 'faq', 'faq.json'), 'utf8'));
const watch = JSON.parse(readFileSync(join(ROOT, 'tools', 'viber', 'content-watch.json'), 'utf8'));

/** The same folding the Worker uses, so a test passing here means the Worker matches. */
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/gu, '')
  .toLowerCase().replace(/ς/gu, 'σ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The Worker's rule: the longest matching key wins. */
const answer = text => {
  const asked = ' ' + fold(text) + ' ';
  let best = null, length = 0;
  for (const item of faq.items) {
    for (const key of item.keys) {
      const k = fold(key);
      if (k && k.length > length && asked.includes(' ' + k + ' ')) { best = item; length = k.length; }
    }
  }
  return best;
};

test('every entry has keys, a title and a text', () => {
  assert.ok(faq.items.length >= 15, `only ${faq.items.length} answers`);
  assert.ok(typeof faq.fallback === 'string' && faq.fallback.length > 10);
  for (const item of faq.items) {
    assert.ok(Array.isArray(item.keys) && item.keys.length, `${item.title} has no keys`);
    assert.ok(item.title && item.title.length <= 40, `${item.title}: title too long`);
    assert.ok(item.text && item.text.length > 20, `${item.title}: text too short`);
    assert.ok(item.text.length <= 900, `${item.title}: text too long for a chat reply`);
  }
});

test('no key is claimed by two entries, or one of them can never be reached', () => {
  const owner = new Map();
  for (const item of faq.items) {
    for (const key of item.keys) {
      const k = fold(key);
      assert.ok(k, `${item.title} has an empty key`);
      assert.ok(!owner.has(k), `the key "${k}" is in both "${owner.get(k)}" and "${item.title}"`);
      owner.set(k, item.title);
    }
  }
});

test('the longer question wins over the shorter key inside it', () => {
  assert.equal(answer('διαγραφή λογαριασμού').title, 'Διαγραφή λογαριασμού');
  assert.equal(answer('λογαριασμός').title, 'Λογαριασμός');
});

test('accents, capitals and a whole sentence still find the answer', () => {
  for (const asked of ['συγχρονισμός', 'ΣΥΓΧΡΟΝΙΣΜΟΣ', 'πώς δουλεύει ο συγχρονισμος;']) {
    assert.equal(answer(asked).title, 'Συγχρονισμός', `"${asked}" did not match`);
  }
  assert.equal(answer('ειναι δωρεαν;').title, 'Κόστος');
});

test('a word inside a longer word does not match', () => {
  assert.equal(answer('καλημέρα σε όλους'), null);
  assert.equal(answer('ευχαριστώ πολύ'), null);
});

test('every link points at this app over https', () => {
  for (const item of faq.items) {
    if (!item.href) continue;
    assert.match(item.href, /^https:\/\/6d9757cmp5-creator\.github\.io\/ekab-spoudi\//, item.title);
  }
});

test('the answers say what the app is not', () => {
  const limits = faq.items.find(i => i.title === 'Τι είναι και τι δεν είναι');
  assert.ok(limits, 'no entry states the limits of the app');
  assert.match(limits.text, /δεν είναι ιατρική συσκευή/);
});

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
