// Progress per section: counts, share correct, memory from the shared model, weakest group.
import test from 'node:test';
import assert from 'node:assert/strict';
import './model.js';
import * as S from './sections.mjs';

const M = globalThis.EkabLearningModel, DAY = 86400000, now = Date.parse('2026-06-10T09:00:00Z');

test('summarize: share correct, review count and weakest group', () => {
  const r = S.summarize({ id: 'x', name: 'X', href: 'x.html', total: 10, rows: [
    { group: 'A', n: 2, s: 2, R: 0.95 }, { group: 'B', n: 2, s: 0, R: 0.5 }, { group: 'B', n: 1, s: 1, R: 0.8 }, { group: 'B', n: 1, s: 0, wrong: true }, { group: 'C', n: 0, s: 0 }
  ] });
  assert.equal(r.answered, 4); assert.equal(r.attempts, 6); assert.equal(r.pct, 3 / 6);
  assert.equal(r.due, 3, 'two faded and one last answered wrong'); assert.ok(Math.abs(r.memory - (0.95 + 0.5 + 0.8) / 3) < 1e-12);
  assert.deepEqual(r.weakest, { group: 'B', pct: 1 / 4 });
});

test('summarize: nothing answered gives empty values, all correct gives no weakest group', () => {
  const empty = S.summarize({ id: 'x', name: 'X', href: '', total: 5, rows: [{ group: 'A', n: 0, s: 0 }] });
  assert.equal(empty.answered, 0); assert.equal(empty.pct, null); assert.equal(empty.memory, null); assert.equal(empty.weakest, null);
  const perfect = S.summarize({ id: 'x', name: 'X', href: '', total: 5, rows: [{ group: 'A', n: 3, s: 3 }] });
  assert.equal(perfect.weakest, null);
});

test('global standard: catalog from lessons and sets, memory from the answer timeline', () => {
  const data = { levels: [{ title: 'Επίπεδο 1', lessons: [{ quiz: [{ id: 'L1' }, { id: 'L2' }] }] }], exams: [{ key: '1', label: 'Σετ 1', questions: [{ id: 'E1' }] }] };
  const cat = S.globalStandardCatalog(data);
  assert.deepEqual(cat, [{ id: 'L1', group: 'Επίπεδο 1' }, { id: 'L2', group: 'Επίπεδο 1' }, { id: 'E1', group: 'Σετ 1' }]);
  const rows = S.globalStandardRows(M, { L1: { g: 'Επίπεδο 1', ev: [[now - 2 * DAY, 1]] }, L2: { g: 'Επίπεδο 1', ev: [] }, E1: { ev: [[now - DAY, 0], ['bad', 1]] } }, now);
  assert.equal(rows.length, 2, 'questions without answers are left out');
  assert.equal(rows[0].group, 'Επίπεδο 1'); assert.equal(rows[0].n, 1); assert.equal(rows[0].s, 1);
  assert.ok(Math.abs(rows[0].R - 0.9) < 1e-9, 'first correct answer: S = 2 days, so R = 0.9 after 2 days');
  assert.equal(rows[1].group, 'Διεθνές πρότυπο', 'older records without a group');
  assert.equal(rows[1].n, 1, 'malformed events are ignored');
  assert.equal(rows[1].wrong, true); assert.equal(rows[1].R, undefined, 'no memory value for a question last answered wrong');
  const withDone = S.globalStandardRows(M, { L1: { g: 'Επίπεδο 1', ev: [[now, 1]] }, 'done.L1-01': { g: 'Επίπεδο 1', ev: [[now, 1]] }, 'done.exam-1': { ev: [[now, 1]] } }, now);
  assert.equal(withDone.length, 1, 'path markers (done.*) are not counted as answered questions');
});

test('pharmacology cases: topic groups, older records without topic or timeline still count', () => {
  const rows = S.pharmaRows(M, { a: { attempts: 2, correct: 1, ev: [[now - DAY, 0], [now, 1]], topic: 'Αναφυλαξία' }, b: { attempts: 1, correct: 1 }, c: { attempts: 0, correct: 0 } }, now);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(r => r.group), ['Αναφυλαξία', 'Άλλα σενάρια']);
  assert.ok(Number.isFinite(rows[0].R)); assert.equal(rows[1].R, undefined); assert.equal(rows[1].wrong, false);
});

test('seminars: self-checks, quiz and graded scenarios per course', () => {
  const rows = S.seminarRows({ als: { right: [0, 1], needs: [1, 2], mcRight: [0], mcNeeds: [3], scenarioGrades: { 0: { verdict: 'partial' }, 1: { verdict: 'uncertain' } } } });
  assert.equal(rows.length, 6, 'a question both right and to repeat counts once, as right; uncertain scenarios do not count');
  assert.equal(rows.reduce((a, r) => a + r.s, 0), 3.5);
  assert.ok(rows.every(r => r.group === 'ALS'));
});

test('exam simulations: runs, passes and mean grade', () => {
  const s = S.examSimSummary([{ type: 'eoppep', grade: 12 }, { type: 'saek', grade: 8 }, { type: 'practical', passed: true }, null]);
  assert.equal(s.runs, 3); assert.equal(s.passed, 2); assert.equal(s.avgGrade, 10); assert.equal(s.last.type, 'practical');
});

test('SAEK and EOPPEP rows come from the model adapters', () => {
  const bank = [{ id: 'q1', courseId: '01', course: 'Ανατομία', difficulty: 1 }, { id: 'q2', courseId: '02', course: 'Φυσιολογία', difficulty: 2 }];
  const saek = S.saekRows(M, bank, { q1: { correct: 1, incorrect: 1, lastAt: now - DAY } }, now);
  assert.equal(saek[0].group, 'Ανατομία'); assert.equal(saek[0].n, 2); assert.ok(Number.isFinite(saek[0].R)); assert.equal(saek[1].n, 0);
  const eop = S.eoppepRows(M, ['EOP-A-001', 'EOP-B-001'], { 'EOP-B-001': { reviewHistory: [{ at: new Date(now - DAY).toISOString(), result: 'correct' }] } }, now);
  assert.deepEqual(eop.map(r => r.group), ['Ομάδα Α', 'Ομάδα Β']); assert.equal(eop[1].n, 1);
});

test('global standard total matches the questions in the data file', async () => {
  const { readFileSync } = await import('node:fs');
  const data = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
  assert.equal(S.globalStandardCatalog(data).length, S.GS_TOTAL);
});
