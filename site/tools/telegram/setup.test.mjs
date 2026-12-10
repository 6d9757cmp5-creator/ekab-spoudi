import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { DESCRIPTION, WELCOME, TOPIC_ICONS, INVITE_LINKS, pickIcon, athensDate, postsFor, checkPost, rotationPost, verifiedTerms, eoppepOrder, chapterOrder } from './setup.mjs';

const rotation = JSON.parse(readFileSync(new URL('./weekly-rotation.json', import.meta.url), 'utf8'));
const glossary = JSON.parse(readFileSync(new URL('../../medical-terms.json', import.meta.url), 'utf8'));
const siteRoot = new URL('../../', import.meta.url);
const hubText = ['pages/source/study/study.html', 'pages/source/practice/practice.html', 'pages/source/tools/tools.html']
  .map(f => readFileSync(new URL(f, siteRoot), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).join(' ');
const pageFiles = new Set(readdirSync(siteRoot, { recursive: true }).map(f => String(f).replace(/\\/g, '/')));
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);

const official = JSON.parse(readFileSync(new URL('../../official_questions.json', import.meta.url), 'utf8'));
const bank = JSON.parse(readFileSync(new URL('../../content/saek/exam-bank.json', import.meta.url), 'utf8'));
const sources = { eoppep: eoppepOrder(official), chapters: chapterOrder(bank) };

test('every repeating post of a whole year is valid, fits Telegram and never repeats within the year', () => {
  const texts = { 0: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (let i = 0; i < 364; i++) {
    const date = addDays(rotation.start, i), p = rotationPost(date, rotation, glossary, sources);
    const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
    if (!p) { assert.equal(weekday, 1, `nothing on ${date}`); continue; }
    checkPost(p); texts[weekday].push(p.text || p.question);
  }
  for (const w of [0, 3]) assert.equal(new Set(texts[w]).size, 52, `weekday ${w} repeats within a year`);
  for (const w of [5, 6]) assert.equal(new Set(texts[w]).size, 26, `weekday ${w} should use all 26`);
  assert.equal(rotationPost('2026-12-17', rotation, glossary, sources), null, 'the dated first week is not repeated');
  assert.equal(rotationPost('2026-12-21', rotation, glossary, sources), null, 'Monday belongs to the tip');
});

test('the EOPPEP question and its answer are exactly the reviewed ones the app publishes, with their source', () => {
  assert.equal(new Set(sources.eoppep.map(q => q.id)).size, sources.eoppep.length, 'each question once');
  const p = rotationPost('2026-12-23', rotation, glossary, sources);
  const q = sources.eoppep[0];
  assert.equal(q.answerStatus, 'reviewed_educational');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  assert.ok(p.text.includes(esc(q.question)) && p.text.includes(`<tg-spoiler>${esc(q.answer)}</tg-spoiler>`));
  assert.match(p.text, /όχι επίσημο λυσάρι/);
});

test('every ΣΑΕΚ chapter is one, with a page that exists, and courses take turns', () => {
  assert.equal(sources.chapters.length, 247);
  assert.notEqual(sources.chapters[0].courseId, sources.chapters[1].courseId);
  for (const c of sources.chapters) {
    const name = c.href.split('#')[0];
    assert.ok([...pageFiles].some(x => x.endsWith('/' + name) || x === name), `no page ${name}`);
  }
  assert.equal(rotationPost('2026-12-20', rotation, glossary, sources).silent, true, 'Sunday morning is silent');
});

test('a term comes only from the glossary, with a source at its exact section', () => {
  const terms = verifiedTerms(glossary);
  assert.ok(terms.length >= 10);
  const p = rotationPost('2026-12-22', rotation, glossary);
  const shown = terms.find(t => p.text.includes(t.term.replace(/&/g, '&amp;')));
  assert.ok(shown, 'the term is one of the verified glossary terms');
  assert.equal(shown.sourceType, 'direct-section');
  assert.ok(p.text.includes(shown.definition.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')));
});

test('every tool says exactly what the app itself says, and its page exists', () => {
  for (const f of rotation.features) {
    assert.ok(hubText.includes(f.text), `"${f.text}" is not the app's own description of ${f.title}`);
    assert.ok(hubText.includes(f.title.replace(/ ΣΑΕΚ$/, '')) || f.title === 'Βίντεο ΣΑΕΚ', `title ${f.title}`);
    const page = f.path.split('?')[0], name = page.split('/').pop();
    assert.ok([...pageFiles].some(x => x === page || x.endsWith('/' + name)), `no page ${page}`);
  }
});

test('polls fit Telegram and never repeat an option', () => {
  for (const p of rotation.polls) {
    checkPost({ date: '2026-12-19', type: 'poll', question: p.question, options: p.options });
    assert.equal(new Set(p.options).size, p.options.length);
  }
});

test('the welcome lists every tag the posts use', () => {
  for (const name of ['συμβουλή', 'όρος', 'οδηγός', 'νέα']) assert.ok(WELCOME.includes(`#${name}@ekab_spoudi`), name);
});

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
