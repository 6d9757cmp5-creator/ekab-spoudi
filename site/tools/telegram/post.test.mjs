/* What goes to the channel is checked here before anything is sent.

   Run: node --test tools/telegram/post.test.mjs
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  isoWeek, announceText, changesText, tipText, quizPool, quizOfDay, quizMeta, flashcardOfDay,
  introOfDay, decoratedQuestion, labelledQuestion, trueFalseOfDay, mistakeOfDay, flashcardText, statsText,
  LIMITS, SITE, photoChapters, photoQuizOfDay} from './post.mjs';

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

test('a question knows its real, measured place in the bank', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const q = quizOfDay(pool, 20000);
  const meta = quizMeta(pool, q);
  assert.equal(meta.total, pool.length);
  assert.ok(meta.position >= 1 && meta.position <= pool.length);
  assert.equal(pool[meta.position - 1].id, q.id);
});

test('the flashcard never repeats the same day\'s poll question', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  for (let day = 20000; day < 20000 + pool.length; day++) {
    const q = quizOfDay(pool, day);
    const f = flashcardOfDay(pool, day);
    assert.notEqual(f.id, q.id, `day ${day}: the flashcard picked the same question as the quiz`);
    assert.ok(f.question.length > 0 && f.answer.length > 0);
    assert.ok(f.explanation.length <= LIMITS.explanation);
    assert.ok(f.href.startsWith(SITE));
  }
});

test('the daily opening rotates, in plain Greek, without emoji or capitals', () => {
  const seen = new Set(Array.from({ length: 10 }, (_, d) => introOfDay(d)));
  assert.ok(seen.size >= 3, 'the opening barely changes');
  for (const line of seen) {
    assert.ok(!/\p{Extended_Pictographic}/u.test(line), `emoji in "${line}"`);
    assert.ok(!/\b[Α-ΩΆΈΉΊΌΎΏ]{4,}\b/u.test(line), `capitals in "${line}"`);
  }
});

test('the decorated question always fits Telegram, and still names the real question', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  for (let day = 20000; day < 20000 + 40; day++) {
    const q = quizOfDay(pool, day);
    const meta = quizMeta(pool, q);
    const text = decoratedQuestion(q, meta, day);
    assert.ok(text.length <= LIMITS.question);
    assert.ok(text.includes(q.question));
  }
});

test('a decoration that would not fit is dropped, never the question itself', () => {
  const longQuestion = 'Ε'.repeat(LIMITS.question);
  const text = decoratedQuestion({ question: longQuestion, difficulty: 2 }, { position: 1, total: 1 }, 0);
  assert.equal(text, longQuestion);
});

test('the flashcard message hides the answer behind a spoiler and escapes HTML', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const f = flashcardOfDay(pool, 20001);
  const meta = quizMeta(pool, f);
  const text = flashcardText(f, meta, 20001);
  assert.ok(text.includes('<tg-spoiler>') && text.includes('</tg-spoiler>'));
  assert.ok(text.includes(f.question) || text.length <= LIMITS.question, 'the question is missing');
  const withAmpersand = flashcardText({ ...f, answer: 'A & B < C' }, meta, 20001);
  assert.ok(withAmpersand.includes('A &amp; B &lt; C'));
});

test('the true/false pick is always one real answer against one real wrong option, never a rewritten statement', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const places = new Set();
  for (let day = 20000; day < 20000 + 40; day++) {
    const q = trueFalseOfDay(pool, day);
    const item = pool.find(i => i.id === q.id);
    assert.equal(q.options.length, 2);
    assert.equal(q.options[q.correct], item.answer, `${q.id}: the marked answer is not the bank's answer`);
    const other = q.options[1 - q.correct];
    assert.ok(item.wrong.includes(other), `${q.id}: "${other}" is not one of the bank's own wrong options`);
    assert.ok(q.explanation.length <= LIMITS.explanation);
    places.add(q.correct);
  }
  assert.ok(places.size === 2, 'the real answer always lands in the same slot');
});

test('true/false never picks the same item the quiz or flashcard already used that day', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  for (let day = 20000; day < 20000 + pool.length; day++) {
    const q = quizOfDay(pool, day);
    const f = flashcardOfDay(pool, day);
    const tf = trueFalseOfDay(pool, day);
    assert.notEqual(tf.id, q.id, `day ${day}: true/false repeated the quiz's own question`);
    assert.notEqual(tf.id, f.id, `day ${day}: true/false repeated the flashcard's own question`);
  }
});

test('"find the mistake" always marks one of the quiz\'s own wrong options, and explains the real answer', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  for (let day = 20000; day < 20000 + 40; day++) {
    const q = mistakeOfDay(pool, day);
    const item = pool.find(i => i.id === q.id);
    assert.equal(q.options.length, 4);
    assert.ok(item.wrong.includes(q.options[q.correct]), `${q.id}: the marked "mistake" is not one of the bank's own wrong options`);
    assert.notEqual(q.options[q.correct], item.answer, `${q.id}: the real answer was marked as the mistake`);
    assert.ok(q.explanation.includes(item.answer.replace(/[.·]$/, '')), `${q.id}: the explanation does not name the real answer`);
    assert.ok(q.explanation.length <= LIMITS.explanation);
  }
});

test('labelledQuestion uses the given label instead of the rotating intro, and still respects the limit', () => {
  const pool = quizPool(bank, mcq).map(i => ({ ...i, wrong: mcq[i.id] }));
  const q = quizOfDay(pool, 20000);
  const meta = quizMeta(pool, q);
  const text = labelledQuestion('Βρες το λάθος', q, meta);
  assert.ok(text.startsWith('Βρες το λάθος —'));
  assert.ok(text.includes(q.question));
  assert.ok(text.length <= LIMITS.question);
  const longQuestion = 'Ε'.repeat(LIMITS.question);
  assert.equal(labelledQuestion('Βρες το λάθος', { question: longQuestion, difficulty: 2 }, { position: 1, total: 1 }), longQuestion);
});

test('stats after the quiz read back only real numbers, and say nothing when nobody voted', () => {
  const q = { correct: 1 };
  assert.equal(statsText(null, q), '');
  assert.equal(statsText({ total_voter_count: 0, options: [] }, q), '');
  const text = statsText({ total_voter_count: 10, options: [{ voter_count: 2 }, { voter_count: 8 }] }, q);
  assert.equal(text, 'Χθες απάντησαν 10 άτομα, 80% σωστά.');
  const one = statsText({ total_voter_count: 1, options: [{ voter_count: 0 }, { voter_count: 1 }] }, q);
  assert.equal(one, 'Χθες απάντησαν 1 άτομο, 100% σωστά.');
});

test('the picture question picks a chapter that really has a photo, and credits it', () => {
  const review = {
    assets: {
      drawing: { filename: 'a.svg', title: 'Σχέδιο' },
      photo: { filename: 'real-01-02.jpg', title: 'Οστά', caption: 'Πρόσθια όψη.', author: 'Αντιγόνη', license: 'Public domain' },
    },
    placements: { '01-01': ['drawing'], '01-02': ['drawing', 'photo'] },
  };
  assert.deepEqual(photoChapters(review), { '01-02': 'photo' }, 'a chapter with only an SVG is left out');

  const pool = [
    { id: 'a', courseId: '01', chapter: '1', question: 'Χωρίς εικόνα;', answer: 'Ναι', wrong: ['Όχι'], course: 'Ανατομία', chapterTitle: 'Κ1', href: 'x.html' },
    { id: 'b', courseId: '01', chapter: '2', question: 'Τι δείχνει;', answer: 'Οστά', wrong: ['Μύες'], course: 'Ανατομία', chapterTitle: 'Κ2', href: 'y.html' },
  ];
  const q = photoQuizOfDay(pool, review, 0);
  assert.equal(q.id, 'b', 'only the chapter with a photo can be picked');
  assert.match(q.photo, /\/assets\/education\/real-01-02\.jpg$/);
  assert.match(q.caption, /Αντιγόνη · Public domain/, 'the credit comes from the image, not from us');
  assert.equal(q.options[q.correct], 'Οστά');
  assert.equal(photoQuizOfDay(pool, { assets: {}, placements: {} }, 0), null, 'no photos, no question');
});

test('a photo whose name is not plain ASCII is skipped, so the URL we hand Telegram always works', () => {
  const review = {
    assets: { greek: { filename: 'Ανατομία.png', title: 'Τ' }, plain: { filename: 'real-01-02.jpg', title: 'Τ' } },
    placements: { '01-01': ['greek'], '01-02': ['plain'] },
  };
  assert.deepEqual(photoChapters(review), { '01-02': 'plain' });
});
