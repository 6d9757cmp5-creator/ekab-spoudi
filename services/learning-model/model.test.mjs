import test from 'node:test';
import assert from 'node:assert/strict';
import './model.js';
const M = globalThis.EkabLearningModel;
const DAY = 86400000, now = Date.UTC(2026, 11, 1);
// deterministic random numbers (Park–Miller) and N(0,1) (Box–Muller)
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());

test('Wilson interval and Φ match textbook values', () => {
  const w = M.wilson(8, 10);
  assert.ok(Math.abs(w.lo - 0.490) < 0.005 && Math.abs(w.hi - 0.943) < 0.005);
  assert.ok(Math.abs(M.phi(1.96) - 0.975) < 1e-3 && Math.abs(M.phi(0) - 0.5) < 1e-6);
});

test('Exact binomial tail equals brute-force enumeration', () => {
  for (const [n, T, p] of [[20, 10, 0.5], [20, 12, 0.63], [10, 1, 0.1], [5, 5, 0.9]]) {
    let s = 0; for (let k = T; k <= n; k++) { let c = 1; for (let i = 0; i < k; i++) c = c * (n - i) / (i + 1); s += c * p ** k * (1 - p) ** (n - k); }
    assert.ok(Math.abs(M.binomTail(n, T, p) - s) < 1e-9, `${n},${T},${p}`);
  }
  assert.equal(M.binomTail(20, 0, 0.3), 1); assert.equal(M.binomTail(20, 21, 0.9), 0);
});

test('Ability recovery: a simulated student is found within 2.5 standard errors', () => {
  const r = rng(11);
  for (const trueTheta of [-1, 0, 0.8, 1.6]) {
    const obs = Array.from({ length: 300 }, () => { const b = -2 + 4 * r(); return { b, s: r() < M.sigmoid(trueTheta - b) ? 1 : 0, n: 1 }; });
    const f = M.fitAbility(obs);
    assert.ok(Math.abs(f.theta - trueTheta) < 2.5 * f.se + 0.1, `θ=${trueTheta} got ${f.theta.toFixed(2)} ± ${f.se.toFixed(2)}`);
  }
});

test('Probabilities are calibrated: questions predicted at ~p are answered correctly ~p of the time', () => {
  const r = rng(5), bins = Array.from({ length: 5 }, () => ({ p: 0, y: 0, n: 0 }));
  for (let s = 0; s < 200; s++) {
    const theta = gauss(r), train = Array.from({ length: 40 }, () => { const b = -2 + 4 * r(); return { b, s: r() < M.sigmoid(theta - b) ? 1 : 0, n: 1 }; });
    const f = M.fitAbility(train);
    for (let k = 0; k < 20; k++) { const b = -2 + 4 * r(), p = M.sigmoid(f.theta - b), y = r() < M.sigmoid(theta - b) ? 1 : 0; const bin = bins[Math.min(4, Math.floor(p * 5))]; bin.p += p; bin.y += y; bin.n++; }
  }
  for (const b of bins) if (b.n > 80) assert.ok(Math.abs(b.p / b.n - b.y / b.n) < 0.07, `pred ${(b.p / b.n).toFixed(2)} vs actual ${(b.y / b.n).toFixed(2)}`);
});

test('Pass probability is calibrated against simulated exams', () => {
  const r = rng(23); let brier = 0, base = 0; const N = 150, preds = [], outcomes = [];
  for (let s = 0; s < N; s++) {
    const theta = 0.6 * gauss(r);
    const items = Array.from({ length: 60 }, (_, i) => { const b = [-0.8, 0.2, 1.2][i % 3], y = r() < M.sigmoid(theta - b) ? 1 : 0; return { id: 'q' + i, courseId: 'x', b, s: y, n: 1, c: y, w: 1 - y, lastAt: now, read: true }; });
    const f = M.forecast(items, M.ability(items, now), { n: 20, passRatio: 0.5, now });
    let score = 0; for (let k = 0; k < 20; k++) { const b = items[Math.floor(r() * 60)].b; score += r() < M.sigmoid(theta - b) ? 1 : 0; }
    preds.push(f.pPass); outcomes.push(score >= 10 ? 1 : 0);
  }
  const rate = outcomes.reduce((a, b) => a + b, 0) / N;
  preds.forEach((p, i) => { brier += (p - outcomes[i]) ** 2; base += (rate - outcomes[i]) ** 2; });
  assert.ok(brier / N < base / N, `forecast Brier ${(brier / N).toFixed(3)} must beat the base rate ${(base / N).toFixed(3)}`);
  const meanPred = preds.reduce((a, b) => a + b, 0) / N;
  assert.ok(Math.abs(meanPred - rate) < 0.12, `mean predicted ${meanPred.toFixed(2)} vs actual pass rate ${rate.toFixed(2)}`);
});

test('Memory: R = 0.9 after S days; a hard recall after a long gap strengthens memory most', () => {
  const S = M.stabilityDays(2, 0);
  assert.ok(Math.abs(M.retrievability(now - S * DAY, S, now) - 0.9) < 1e-9);
  const short = M.stabilityFromEvents([{ t: 0, g: 1 }, { t: 1 * DAY, g: 1 }]).S;
  const long = M.stabilityFromEvents([{ t: 0, g: 1 }, { t: 10 * DAY, g: 1 }]).S;
  const wrong = M.stabilityFromEvents([{ t: 0, g: 1 }, { t: 10 * DAY, g: 0 }]).S;
  assert.ok(long > short && short > 2 && wrong < 2, `short ${short} long ${long} wrong ${wrong}`);
});

test('Course abilities pool towards the global one; recent answers count more', () => {
  const items = [
    ...Array.from({ length: 40 }, (_, i) => ({ id: 'a' + i, courseId: 'A', b: 0, s: 1, n: 1, lastAt: now })),
    { id: 'b0', courseId: 'B', b: 0, s: 0, n: 1, lastAt: now }];
  const ab = M.ability(items, now);
  assert.ok(ab.courses.B.theta > 0 && ab.courses.B.theta < ab.theta, 'one wrong answer does not sink course B');
  const old = M.ability([{ id: 'x', courseId: 'X', b: 0, s: 0, n: 10, lastAt: now - 365 * DAY }, { id: 'y', courseId: 'X', b: 0, s: 10, n: 10, lastAt: now }], now);
  assert.ok(old.theta > 0.5, 'a year-old failure weighs less than today\'s success');
});

test('Not-studied material is not counted as known', () => {
  assert.equal(M.itemState({ b: 0, s: 0, n: 0 }, 1, now).q, M.sigmoid(1 - M.GAP_NEW));
  assert.equal(M.itemState({ b: 0, s: 0, n: 0, read: true }, 1, now).q, M.sigmoid(1 - M.GAP_READ));
});

test('Exam-date forecast: stopping loses memory, keeping a pace gains; required pace reaches the target', () => {
  const items = Array.from({ length: 100 }, (_, i) => i < 30 ? { id: 'q' + i, courseId: 'x', b: 0, s: 1, n: 1, c: 1, w: 0, lastAt: now, S: 3 } : { id: 'q' + i, courseId: 'x', b: 0, s: 0, n: 0, read: false });
  const ab = M.ability(items, now), examAt = now + 30 * DAY;
  const fe = M.forecastExam(items, ab, { examAt, now, pace: 3 });
  assert.ok(fe.keep.pPass > fe.stop.pPass && fe.learned === 70);
  const rp = M.requiredPace(items, ab, { examAt, now, target: 0.8 });
  if (rp.reachable) assert.ok(M.forecastExam(items, ab, { examAt, now, pace: rp.pace }).keep.pPass >= 0.8 - 1e-9);
});

test('Backtest: the model predicts a simulated student better than a running average', () => {
  const r = rng(77), theta = 0.4, events = []; let t = now - 60 * DAY;
  const bs = Array.from({ length: 80 }, () => -1.5 + 3 * r());
  for (let k = 0; k < 600; k++) { const i = Math.floor(r() * 80); t += r() * 0.2 * DAY; events.push({ id: 'q' + i, t, g: r() < M.sigmoid(theta - bs[i]) ? 1 : 0, b: bs[i] }); }
  const bt = M.backtest(events);
  assert.ok(bt.n > 500 && bt.brier < bt.baseline, `model ${bt.brier.toFixed(3)} vs baseline ${bt.baseline.toFixed(3)}`);
  for (const c of bt.calibration) if (c.n > 60) assert.ok(Math.abs(c.pred - c.actual) < 0.12, JSON.stringify(c));
});

test('Adaptive choice prefers questions near the 70% target', () => {
  const mk = (id, b) => ({ id, courseId: 'x', b, s: 0, n: 0, read: true });
  let hits = 0; const r = rng(1);
  for (let i = 0; i < 400; i++) if (M.chooseAdaptive([mk('e', -3), mk('f', -1.25), mk('h', 3)], { theta: 0, se: 0.3, now, random: r }).id === 'f') hits++;
  assert.ok(hits > 250, hits + '/400');
});

test('Store adapters read SAEK history and EOPPEP review history', () => {
  const s = M.saekItems([{ id: 'saek-01-1', courseId: '01', difficulty: '2' }], { 'saek-01-1': { correct: 2, partial: 1, incorrect: 1, lastAt: now } });
  assert.deepEqual([s[0].s, s[0].n, s[0].b], [2.5, 4, 0.2]);
  const e = M.eoppepItems(['EOP-A-001'], { 'EOP-A-001': { reviewHistory: [{ at: new Date(now - DAY).toISOString(), result: 'assisted' }, { at: new Date(now).toISOString(), result: 'correct' }] } });
  assert.deepEqual([e[0].s, e[0].n, e[0].group], [1.5, 2, 'A']); assert.ok(e[0].S > 1);
  assert.equal(M.eoppepTimeline({ 'EOP-A-001': { reviewHistory: [{ at: new Date(now).toISOString(), result: 'correct' }] } }).length, 1);
});

test('The forgetting curve earns its place: with a student who forgets, memory improves the predictions', () => {
  const r = rng(91), theta = 0.5, bs = Array.from({ length: 60 }, () => -1 + 2 * r()), last = {}, S = {}; const events = []; let t = now - 120 * DAY;
  for (let k = 0; k < 900; k++) {
    const i = Math.floor(r() * 60); t += r() * 0.4 * DAY;
    const R = last[i] ? Math.exp(Math.log(0.9) * (t - last[i]) / DAY / S[i]) : 0;
    const p = R * M.sigmoid(theta - bs[i] + 1.5) + (1 - R) * M.sigmoid(theta - bs[i] - 0.5); // true student: recall fades
    const g = r() < p ? 1 : 0; events.push({ id: 'q' + i, t, g, b: bs[i] });
    S[i] = last[i] ? (g ? S[i] * 2.5 : 1) : (g ? 2 : 1); last[i] = t;
  }
  const withMemory = M.backtest(events), without = M.backtest(events, { memory: false });
  assert.ok(withMemory.brier < without.brier, `with memory ${withMemory.brier.toFixed(4)} vs without ${without.brier.toFixed(4)}`);
  assert.ok(withMemory.brier < withMemory.baseline);
});
