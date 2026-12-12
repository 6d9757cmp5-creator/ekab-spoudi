import assert from 'node:assert/strict';
import test from 'node:test';
const store = new Map();
globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const { validAnswerLog, mergeAnswerLog, readAnswerLogValues, applyAnswerLogValues } = await import('./answer-logs.js');
const { validValue, mergeEntry, captureEdits, validateManifest, SCHEMA } = await import('./sync-model.js');
const A = 'a'.repeat(32), B = 'b'.repeat(32), T = 1765500000000;

test('valid logs pass, malformed ones fail', () => {
  assert.ok(validAnswerLog('a:gs', { 'L1-01': { g: 'Επίπεδο 1', ev: [[T, 1]] } }));
  assert.ok(validAnswerLog('a:pharma', { 'single-01': { attempts: 2, correct: 1, streak: 0, ev: [[T, 1], [T + 1, 0]], topic: 'x', lastAt: T + 1, dueAt: 0 } }));
  assert.ok(validAnswerLog('a:pharma', { 'single-02': { attempts: 1, correct: 1 } }), 'older records without a timeline');
  assert.ok(!validAnswerLog('a:gs', { 'L1-01': { g: 'x', ev: [[T, 2]] } }));
  assert.ok(!validAnswerLog('a:gs', { 'bad id': { g: 'x', ev: [] } }));
  assert.ok(!validAnswerLog('a:pharma', { 'single-01': { attempts: 1, correct: 2 } }));
  assert.ok(!validAnswerLog('a:pharma', { 'single-01': { attempts: 1, correct: 1, token: 'x' } }), 'unknown fields');
  assert.ok(validValue('a:gs', null) && !validValue('a:other', {}));
});

test('a causally newer write that missed the other device still keeps both answers', () => {
  const older = { v: { 'L1-01': { g: 'L1', ev: [[T, 0]] } }, clock: { [A]: 1 }, at: T, writer: A };
  const newer = { v: { 'L1-02': { g: 'L1', ev: [[T + 5, 1]] } }, clock: { [A]: 1, [B]: 1 }, at: T + 5, writer: B };
  const m = mergeEntry('a:gs', older, newer);
  assert.deepEqual(Object.keys(m.v).sort(), ['L1-01', 'L1-02']);
  assert.deepEqual(mergeEntry('a:gs', newer, older).v, m.v, 'order does not matter');
});

test('timelines union without duplicates; counts never go below the timeline', () => {
  const a = { 'single-01': { attempts: 2, correct: 1, ev: [[T, 1], [T + 1, 0]], lastAt: T + 1 } };
  const b = { 'single-01': { attempts: 2, correct: 2, ev: [[T, 1], [T + 2, 1]], lastAt: T + 2 } };
  const m = mergeAnswerLog('a:pharma', a, b)['single-01'];
  assert.deepEqual(m.ev, [[T, 1], [T + 1, 0], [T + 2, 1]]);
  assert.equal(m.attempts, 3); assert.equal(m.correct, 2); assert.equal(m.lastAt, T + 2);
  assert.deepEqual(mergeAnswerLog('a:pharma', m && { 'single-01': m }, b), { 'single-01': m }, 'idempotent');
});

test('a reset (null) written later wins over the older log', () => {
  const log = { v: { 'L1-01': { g: 'L1', ev: [[T, 1]] } }, clock: { [A]: 1 }, at: T, writer: A };
  const reset = { v: null, clock: { [A]: 2 }, at: T + 9, writer: A };
  assert.equal(mergeEntry('a:gs', log, reset).v, null);
});

test('local read and apply keep records that cannot be synced', () => {
  store.clear();
  store.set('ekab.gs.answers.v1', JSON.stringify({ 'L1-01': { g: 'L1', ev: [[T, 1]] }, 'weird id!': { g: 'L1', ev: [] } }));
  const values = readAnswerLogValues();
  assert.deepEqual(Object.keys(values['a:gs']), ['L1-01']);
  applyAnswerLogValues({ 'a:gs': { 'L1-02': { g: 'L1', ev: [[T + 3, 0]] } } });
  assert.deepEqual(Object.keys(JSON.parse(store.get('ekab.gs.answers.v1'))).sort(), ['L1-02', 'weird id!']);
  applyAnswerLogValues({});
  assert.deepEqual(Object.keys(JSON.parse(store.get('ekab.gs.answers.v1'))), ['weird id!']);
  assert.equal(store.get('ekab.pharma.adaptive.v1'), undefined);
  store.set('ekab.gs.answers.v1', 'not json');
  assert.deepEqual(readAnswerLogValues(), {}, 'broken local data is skipped, not thrown');
});

test('a manifest carrying answer logs validates end to end', () => {
  const observed = { 'a:gs': { 'L1-01': { g: 'L1', ev: [[T, 1]] } }, 'a:pharma': { 'combo-x-1': { attempts: 1, correct: 0, ev: [[T, 0]] } } };
  const entries = captureEdits({}, {}, observed, A, T);
  assert.doesNotThrow(() => validateManifest({ schema: SCHEMA, userId: 'u', device: A, entries }, 'u'));
});

test('the whole global standard fits in one synced log, with every answer kept', async () => {
  const { readFileSync } = await import('node:fs');
  const d = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
  const ids = [...d.levels.flatMap(l => l.lessons.flatMap(x => [...x.quiz.map(q => q.id), 'done.' + x.id])), ...d.exams.flatMap(e => [...e.questions.map(q => q.id), 'done.exam-' + e.key])];
  assert.equal(new Set(ids).size, ids.length, 'question ids are unique');
  const ev = Array.from({ length: 24 }, (_, i) => [T + i, i % 2]);
  const log = Object.fromEntries(ids.map(id => [id, { g: 'Επίπεδο 5 · Ειδικά Κλινικά Περιστατικά, Ειδικοί Πληθυσμοί & Κρίσεις', ev }]));
  assert.ok(validAnswerLog('a:gs', log), `${ids.length} records with full timelines are valid`);
  assert.ok(validValue('a:gs', log));
});