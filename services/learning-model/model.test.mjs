import test from 'node:test';
import assert from 'node:assert/strict';
import './model.js';
const M = globalThis.EkabLearningModel;
const DAY = 86400000, now = Date.UTC(2026, 11, 1);

test('Wilson 95% interval matches the textbook value', () => {
  const w = M.wilson(8, 10);
  assert.ok(Math.abs(w.lo - 0.490) < 0.005 && Math.abs(w.hi - 0.943) < 0.005, JSON.stringify(w));
  assert.deepEqual(M.wilson(0, 0).n, 0);
});

test('Φ is the standard normal CDF', () => {
  assert.ok(Math.abs(M.phi(0) - 0.5) < 1e-6);
  assert.ok(Math.abs(M.phi(1.96) - 0.975) < 1e-3);
  assert.ok(Math.abs(M.phi(-1) - 0.1587) < 1e-3);
});

test('Rasch MAP ability: more success → higher θ, more answers → smaller SE', () => {
  const lo = M.fitAbility([{ b: 0, s: 2, n: 10 }]), hi = M.fitAbility([{ b: 0, s: 8, n: 10 }]);
  assert.ok(lo.theta < 0 && hi.theta > 0 && Math.abs(lo.theta + hi.theta) < 1e-6);
  const big = M.fitAbility([{ b: 0, s: 80, n: 100 }]);
  assert.ok(big.se < hi.se);
  assert.equal(M.fitAbility([]).theta, 0); // prior mean without evidence
});

test('Forgetting curve: R = 0.9 after S days, stability grows with recalls', () => {
  const S = M.stabilityDays(2, 0);
  assert.ok(Math.abs(M.retrievability(now - S * DAY, S, now) - 0.9) < 1e-9);
  assert.ok(M.stabilityDays(3, 0) > M.stabilityDays(1, 0));
  assert.ok(M.stabilityDays(1, 2) < M.stabilityDays(1, 0));
});

test('Posterior mixes own answers with the ability prior', () => {
  const st = M.itemState({ b: 0, s: 4, n: 4, c: 4, w: 0, lastAt: now }, 0, now);
  assert.ok(Math.abs(st.p - (4 + 2 * 0.5) / 6) < 1e-9 && st.q === st.p);
  assert.equal(M.itemState({ b: 0, s: 0, n: 0 }, 1, now).q, M.sigmoid(1 - M.GAP_NEW));
  assert.equal(M.itemState({ b: 0, s: 0, n: 0, read: true }, 1, now).q, M.sigmoid(1 - M.GAP_READ));
});

test('Exam forecast: probabilities in range and higher with better answers', () => {
  const pool = (s) => Array.from({ length: 50 }, (_, i) => ({ id: 'q' + i, b: 0, s, n: 2, c: Math.round(s), w: 2 - Math.round(s), lastAt: now - DAY }));
  const weak = pool(0.5), strong = pool(2);
  const fw = M.forecast(weak, M.ability(weak), { n: 20, passRatio: 0.5, now });
  const fs = M.forecast(strong, M.ability(strong), { n: 20, passRatio: 0.5, now });
  for (const f of [fw, fs]) assert.ok(f.pPass >= 0 && f.pPass <= 1 && f.lo <= f.expected && f.expected <= f.hi);
  assert.ok(fs.pPass > fw.pPass && fs.expected > fw.expected);
  assert.equal(fs.threshold, 10);
});

test('Adaptive choice prefers questions near the 70% target and returns one of the candidates', () => {
  const easy = { id: 'e', courseId: 'x', b: -3, s: 0, n: 0, read: true }, fit = { id: 'f', courseId: 'x', b: -1.25, s: 0, n: 0, read: true }, hard = { id: 'h', courseId: 'x', b: 3, s: 0, n: 0, read: true };
  let hits = 0; let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 400; i++) if (M.chooseAdaptive([easy, fit, hard], { theta: 0, se: 0.3, now, random: rnd }).id === 'f') hits++;
  assert.ok(hits > 250, 'target question chosen ' + hits + '/400');
  assert.equal(M.orderAdaptive([easy, fit, hard], { theta: 0, now }).length, 3);
});

test('Store adapters read SAEK history and EOPPEP review history', () => {
  const s = M.saekItems([{ id: 'saek-01-1', courseId: '01', difficulty: '2' }], { 'saek-01-1': { correct: 2, partial: 1, incorrect: 1, lastAt: now } });
  assert.deepEqual([s[0].s, s[0].n, s[0].b], [2.5, 4, 0.2]);
  const e = M.eoppepItems(['EOP-A-001'], { 'EOP-A-001': { reviewHistory: [{ at: new Date(now).toISOString(), result: 'assisted' }, { at: new Date(now).toISOString(), result: 'correct' }] } });
  assert.deepEqual([e[0].s, e[0].n, e[0].group], [1.5, 2, 'A']);
});
