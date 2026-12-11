// The review dates come from the shared learning model (R = 0.9^(t/S) → next review after S days).
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../services/learning-model/model.js';
import './study-scheduler.js';

const M = globalThis.EkabLearningModel, S = globalThis.EkabStudyScheduler, DAY = 86400000;
const t0 = new Date('2026-03-02T09:00:00Z');
const gapDays = state => Math.round((Date.parse(state.nextReviewAt) - Date.parse(state.reviewHistory.at(-1).at)) / DAY);

test('a first correct answer is reviewed when recall falls to 0.9 (S = 2 days)', () => {
  const st = {};
  S.record(st, 'correct', t0);
  assert.equal(gapDays(st), 2);
});

test('the gap equals the model stability after every answer', () => {
  const st = {};let at = t0.getTime();
  for (const r of ['correct', 'correct', 'assisted', 'correct', 'correct']) {
    S.record(st, r, new Date(at));
    if (r === 'correct') {
      const { S: stab } = M.stabilityFromEvents(M.eoppepEvents('x', st));
      assert.equal(gapDays(st), Math.max(1, Math.round(stab)));
      at = Date.parse(st.nextReviewAt);
    } else at += DAY;
  }
  assert.ok(gapDays(st) >= 10, 'spaced correct recalls lengthen the gap');
});

test('five spaced correct recalls reach a review gap of about a month', () => {
  const st = {};let at = t0.getTime();const gaps = [];
  for (let i = 0; i < 5; i++) { S.record(st, 'correct', new Date(at)); gaps.push(gapDays(st)); at = Date.parse(st.nextReviewAt); }
  assert.deepEqual(gaps, [2, 4, 9, 18, 38]);
});

test('a wrong answer stays due today', () => {
  const st = {};
  S.record(st, 'correct', t0);
  S.record(st, 'incorrect', new Date(t0.getTime() + DAY));
  assert.equal(S.isDue(st, new Date(t0.getTime() + DAY)), true);
});
