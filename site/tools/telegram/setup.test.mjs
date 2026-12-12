import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { DESCRIPTION, WELCOME, TOPIC_ICONS, INVITE_LINKS, pickIcon, athensDate, postsFor, checkPost, rotationPost, verifiedTerms,
  eoppepOrder, chapterOrder, ercExercises, seminarPoints, bookSteps, interleave, weeklyPools, loadWeeklyData } from './setup.mjs';

const siteRoot = new URL('../../', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(f, siteRoot), 'utf8'));
const rotation = read('tools/telegram/weekly-rotation.json');
const data = loadWeeklyData(read);
const pools = weeklyPools(rotation, data);
const hubText = ['pages/source/study/study.html', 'pages/source/practice/practice.html', 'pages/source/tools/tools.html']
  .map(f => readFileSync(new URL(f, siteRoot), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).join(' ');
const pageFiles = new Set(readdirSync(siteRoot, { recursive: true }).map(f => String(f).replace(/\\/g, '/')));
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const key = p => p.text || p.question;

test('every weekday has more than two years of different posts', () => {
  for (const [day, pool] of Object.entries(pools)) assert.ok(pool.length > 104, `weekday ${day} has only ${pool.length}`);
});

test('two years of morning posts: every one valid, none repeated on its weekday, one every day', () => {
  const seen = {};
  for (let i = 0; i < 728; i++) {
    const date = addDays(rotation.start, i), p = rotationPost(date, rotation, pools);
    assert.ok(p, `nothing on ${date}`);
    checkPost(p);
    const w = new Date(date + 'T12:00:00Z').getUTCDay();
    (seen[w] ||= new Set()).add(key(p));
  }
  for (const [w, set] of Object.entries(seen)) assert.equal(set.size, 104, `weekday ${w} repeats within two years`);
  assert.equal(rotationPost('2026-12-17', rotation, pools), null, 'the dated first week is not repeated');
});

test('every kind keeps turning up through the year', () => {
  const kinds = new Set();
  for (let i = 0; i < 364; i++) {
    const date = addDays(rotation.start, i), day = new Date(date + 'T12:00:00Z').getUTCDay();
    const week = Math.floor(i / 7), pool = pools[day];
    kinds.add(pool[week % pool.length].kind);
  }
  for (const k of ['tip', 'study', 'erc', 'term', 'seminar', 'eoppep', 'tool', 'book', 'question', 'poll', 'chapter']) assert.ok(kinds.has(k), `${k} never appears`);
  assert.deepEqual(interleave([1, 2], ['a', 'b', 'c', 'd']), ['a', 1, 'b', 'c', 2, 'd']);
});

test('ERC exercises: only reviewed ones with a source, each used once, the answer is the app\'s answer', () => {
  const erc = ercExercises(data.exercises);
  const okStatus = new Set(['source_checked', 'scientifically_supported_exercise']);
  assert.ok(erc.every(e => okStatus.has(e.reviewStatus) && /^https:/.test(e.source)));
  const used = [...pools[1], ...pools[2]].filter(x => x.kind === 'erc').map(x => x.e.id);
  assert.equal(new Set(used).size, used.length, 'an exercise appears on both Monday and Tuesday');
  assert.equal(used.length, erc.length);
  const sample = pools[1].find(x => x.kind === 'erc').e;
  const original = data.exercises.find(x => x.id === sample.id);
  assert.equal(sample.options[sample.answer], original.options[original.answer]);
});

test('EOPPEP: the question and answer are exactly the reviewed ones the app publishes, with their source', () => {
  const list = eoppepOrder(data.official);
  assert.equal(new Set(list.map(q => q.id)).size, list.length);
  const p = rotationPost('2026-12-23', rotation, pools), q = list[0];
  assert.equal(q.answerStatus, 'reviewed_educational');
  assert.ok(p.text.includes(esc(q.question)) && p.text.includes(`<tg-spoiler>${esc(q.answer)}</tg-spoiler>`));
  assert.match(p.text, /όχι επίσημο λυσάρι/);
});

test('terms come only from the glossary with a source at the exact section, the text unchanged', () => {
  for (const x of pools[2].filter(e => e.kind === 'term')) {
    assert.equal(x.t.sourceType, 'direct-section');
    assert.ok(verifiedTerms(data.glossary).includes(x.t));
  }
});

test('seminar points are the app\'s own ERC 2025 key points, with the seminar\'s source', () => {
  const points = seminarPoints(data.seminars);
  assert.ok(points.length >= 50);
  for (const s of points) {
    const seminar = data.seminars.find(x => x.name === s.seminar);
    assert.ok(seminar.units.includes(s.unit) && seminar.sources.includes(s.source));
  }
});

test('textbook steps: official ebooks.edu.gr pages, in order, never across a chapter', () => {
  const steps = bookSteps(data.books);
  assert.ok(steps.length > 90);
  for (const s of steps) {
    assert.match(s.pdf, /^https:\/\/ebooks\.edu\.gr\//);
    assert.ok(s.pages.length >= 1 && s.pages.length <= 3);
    for (let i = 1; i < s.pages.length; i++) assert.ok(s.pages[i].page > s.pages[i - 1].page);
  }
});

test('every ΣΑΕΚ chapter once, with a page that exists, courses taking turns', () => {
  const chapters = chapterOrder(data.bank);
  assert.equal(chapters.length, 247);
  assert.notEqual(chapters[0].courseId, chapters[1].courseId);
  for (const c of chapters) {
    const name = c.href.split('#')[0];
    assert.ok([...pageFiles].some(x => x.endsWith('/' + name) || x === name), `no page ${name}`);
  }
  assert.equal(rotationPost('2026-12-20', rotation, pools).silent, true, 'Sunday morning is silent');
  assert.equal(rotationPost('2026-12-19', rotation, pools).silent, true, 'Saturday poll is silent');
});

test('every tool says exactly what the app itself says, and its page exists', () => {
  for (const f of rotation.features) {
    assert.ok(hubText.includes(f.text), `"${f.text}" is not the app's own description of ${f.title}`);
    const page = f.path.split('?')[0], name = page.split('/').pop();
    assert.ok([...pageFiles].some(x => x === page || x.endsWith('/' + name)), `no page ${page}`);
  }
});

test('questions and polls are all different and fit Telegram', () => {
  assert.equal(new Set(rotation.questions).size, rotation.questions.length);
  assert.equal(new Set(rotation.polls.map(p => p.question)).size, rotation.polls.length);
  for (const p of rotation.polls) {
    checkPost({ date: '2026-12-19', type: 'poll', question: p.question, options: p.options });
    assert.equal(new Set(p.options).size, p.options.length);
  }
});

test('the welcome lists every tag the posts use', () => {
  for (const name of ['συμβουλή', 'κουίζ', 'όρος', 'οδηγός', 'νέα']) assert.ok(WELCOME.includes(`#${name}@ekab_spoudi`), name);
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

import { countdownText, COUNTDOWN_MARK } from './setup.mjs';
test('the daily countdown says the days left, and stops after the exam', () => {
  assert.equal(countdownText('2027-05-15', '2027-05-14'), `${COUNTDOWN_MARK}: 1 μέρα\n\nΗ εξέταση είναι στις 15/05/2027.`);
  assert.ok(countdownText('2027-05-15', '2026-12-11').includes('155 μέρες'));
  assert.ok(countdownText('2027-05-15', '2027-05-15').includes('σήμερα'));
  assert.equal(countdownText('2027-05-15', '2027-05-16'), null, 'nothing once the exam has passed');
  assert.equal(countdownText(undefined, '2026-12-11'), null, 'nothing without an exam date');
});

import { updateCountdownPin } from './setup.mjs';
test('the countdown is posted once in the Exams topic, then edited, not posted again', async () => {
  const sent = [];
  const call = async (method, body) => {
    sent.push({ method, body });
    if (method === 'sendMessage') return { message_id: 77 };
    return true;
  };
  const state = {};
  await updateCountdownPin(call, -100, '2027-05-15', '2026-12-11', state, 14);
  assert.equal(state.countdownMessageId, 77);
  assert.equal(sent[0].body.message_thread_id, 14, 'posted in the Exams topic');
  assert.equal(sent[1].method, 'pinChatMessage');
  await updateCountdownPin(call, -100, '2027-05-15', '2026-12-12', state, 14);
  assert.equal(sent.filter(x => x.method === 'sendMessage').length, 1, 'not posted again');
  assert.equal(sent.at(-1).method, 'editMessageText');
  assert.equal(sent.at(-1).body.message_id, 77);
});

import { weeklyThemeText, updateThemePin, weekFromStart } from './setup.mjs';
test('the week count follows the rotation start date', () => {
  const r = { start: '2026-01-05' };
  assert.equal(weekFromStart(r, '2026-01-05'), 0);
  assert.equal(weekFromStart(r, '2026-01-12'), 1);
  assert.equal(weekFromStart(r, '2025-12-01'), 0, 'a date before the start is week 0, never negative');
  assert.equal(weekFromStart({}, '2026-01-05'), 0, 'a rotation without a start does not crash');
});

test('the theme of the week is pinned once, then edited each week', async () => {
  const rotation = { weeklyThemes: [{ title: 'Αεραγωγός', description: 'Α' }, { title: 'Κυκλοφορικό', description: 'Β' }] };
  assert.match(weeklyThemeText(rotation, 0), /Το θέμα της εβδομάδας: Αεραγωγός/);
  assert.equal(weeklyThemeText({ weeklyThemes: [] }, 0), null);

  const sent = [];
  const call = async (method, body) => { sent.push({ method, body }); return method === 'sendMessage' ? { message_id: 55 } : true; };
  const state = {};
  await updateThemePin(call, -100, rotation, 0, state, 5);
  assert.equal(sent[0].body.message_thread_id, 5, 'it goes to Ανακοινώσεις');
  assert.equal(sent[1].method, 'pinChatMessage');
  assert.equal(state.themeMessageId, 55);

  assert.equal(await updateThemePin(call, -100, rotation, 0, state, 5), 'theme already current');
  assert.equal(sent.length, 2, 'the same week sends nothing new');

  await updateThemePin(call, -100, rotation, 1, state, 5);
  assert.equal(sent.at(-1).method, 'editMessageText', 'a new week edits the pinned message');
  assert.match(sent.at(-1).body.text, /Κυκλοφορικό/);
  assert.equal(sent.filter(x => x.method === 'sendMessage').length, 1, 'never a second message');
});
