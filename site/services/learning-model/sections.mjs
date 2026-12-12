/* ΕΚΑΒ Σπουδή — progress per section (Εσύ): what the student knows and where, instead of one total.
 * Pure functions, no DOM, no network, no writes. Memory uses the shared learning model (model.js):
 * R = 0.9^(t/S); an answered question is "for review" when R < 0.9. A section's weakest part is the group
 * (course, set, topic) with the lowest share of correct answers among groups with at least MIN_GROUP answers.
 * Verified by services/learning-model/sections.test.mjs. */
export const MIN_GROUP = 2;
const GRADE = { correct: 1, partial: 0.5, assisted: 0.5, incorrect: 0 };
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** rows: [{group, n, s, R?, wrong?}] → section summary. R: recall now of what was answered right;
 * wrong: last answer wrong (or never right), so due again. Memory averages R only. */
export function summarize({ id, name, href, total, rows }) {
  const done = rows.filter(r => r.n > 0);
  const n = done.reduce((a, r) => a + r.n, 0), s = done.reduce((a, r) => a + r.s, 0);
  const timed = done.filter(r => Number.isFinite(r.R));
  const groups = {};
  for (const r of done) { const g = (groups[r.group] ||= { n: 0, s: 0 }); g.n += r.n; g.s += r.s; }
  const weak = Object.entries(groups).filter(([, g]) => g.n >= MIN_GROUP).map(([group, g]) => ({ group, pct: g.s / g.n }))
    .sort((a, b) => a.pct - b.pct || a.group.localeCompare(b.group, 'el'))[0] || null;
  return {
    id, name, href, total, answered: done.length, attempts: n, pct: n ? s / n : null,
    memory: timed.length ? timed.reduce((a, r) => a + r.R, 0) / timed.length : null,
    due: timed.filter(r => r.R < 0.9).length + done.filter(r => r.wrong).length, weakest: weak && weak.pct < 1 ? weak : null
  };
}

// Memory only for what was last answered right; a question last answered wrong is simply due again.
const withR = (M, ev, now) => {
  if (!ev.length || ev[ev.length - 1].g === 0) return undefined;
  const { S, lastAt } = M.stabilityFromEvents(ev);
  return M.retrievability(lastAt, S, now);
};
const lastWrong = ev => ev.length > 0 && ev[ev.length - 1].g === 0;

/** SAEK bank: items from the model's adapter; memory from the count-based stability (no timeline is stored). */
export function saekRows(M, bank, history, now = Date.now()) {
  return M.saekItems(bank || [], obj(history)).map(it => ({
    group: it.course || it.courseId, n: it.n, s: it.s, wrong: it.n > 0 && !(it.c > 0),
    R: it.n > 0 && it.c > 0 && it.lastAt > 0 ? M.retrievability(it.lastAt, M.stabilityDays(it.c, it.w), now) : undefined
  }));
}

export function eoppepRows(M, ids, records, now = Date.now()) {
  const recs = obj(records);
  return M.eoppepItems(ids, recs).map(it => {
    const ev = M.eoppepEvents(it.id, recs[it.id]), wrong = it.n > 0 && (ev.length ? ev[ev.length - 1].g === 0 : !(it.c > 0));
    return { group: it.group === 'A' ? 'Ομάδα Α' : 'Ομάδα Β', n: it.n, s: it.s, wrong,
      R: it.n > 0 && !wrong && it.lastAt > 0 ? M.retrievability(it.lastAt, it.S, now) : undefined };
  });
}

/** Answer store shared by timeline sections: {id: {ev: [[time, 1|0.5|0], …]}} */
export function timelineEvents(rec) {
  return (Array.isArray(rec?.ev) ? rec.ev : []).filter(e => Array.isArray(e) && Number.isFinite(e[0]) && [0, 0.5, 1].includes(e[1]))
    .map(([t, g]) => ({ t, g })).sort((a, b) => a.t - b.t);
}

/** Global standard (ekab.gs.answers.v1): {id: {g: lesson level or set, ev}}. Totals are checked against the
 * data files by the test, so the progress page does not download them. */
export const GS_TOTAL = 259, PHARMA_TOTAL = 152;
export function globalStandardCatalog(data) {
  const out = [];
  for (const lv of data?.levels || []) for (const l of lv.lessons || []) for (const q of l.quiz || []) if (q.id) out.push({ id: q.id, group: lv.title });
  for (const ex of data?.exams || []) for (const q of ex.questions || []) if (q.id) out.push({ id: q.id, group: ex.label || 'Σετ ' + ex.key });
  return out;
}
export function globalStandardRows(M, store, now = Date.now()) {
  // "done.*" records mark a passed lesson quiz or set on the step-by-step path; they are not questions.
  return Object.entries(obj(store)).filter(([id]) => !id.startsWith('done.')).map(([, rec]) => {
    const ev = timelineEvents(rec);
    return { group: typeof rec?.g === 'string' && rec.g ? rec.g : 'Διεθνές πρότυπο', n: ev.length, s: ev.reduce((a, e) => a + e.g, 0), wrong: lastWrong(ev), R: withR(M, ev, now) };
  }).filter(r => r.n > 0);
}

/** Pharmacology cases (ekab.pharma.adaptive.v1): {id: {attempts, correct, ev?, topic?}} */
export function pharmaRows(M, store, now = Date.now()) {
  return Object.values(obj(store)).filter(h => Number.isInteger(h?.attempts) && h.attempts > 0).map(h => {
    const ev = timelineEvents(h);
    return { group: typeof h.topic === 'string' && h.topic ? h.topic : 'Άλλα σενάρια', n: h.attempts, s: Math.min(h.correct || 0, h.attempts), wrong: ev.length ? lastWrong(ev) : !(h.correct > 0), R: withR(M, ev, now) };
  });
}

/** Seminars and algorithms (ekab.seminar-prep.local.v1): per course self-checked questions, quiz and scenarios. */
export const SEMINARS = { bls: 'BLS/AED', pbls: 'PBLS', ils: 'ILS', phtls: 'PHTLS', als: 'ALS' };
export const SEMINAR_ITEMS = 48 + 12 + 12;
export function seminarRows(store) {
  const rows = [];
  for (const [id, name] of Object.entries(SEMINARS)) {
    const p = obj(obj(store)[id]), list = a => (Array.isArray(a) ? a.filter(Number.isInteger) : []);
    const right = new Set(list(p.right)), needs = list(p.needs).filter(i => !right.has(i));
    const mcRight = new Set(list(p.mcRight)), mcNeeds = list(p.mcNeeds).filter(i => !mcRight.has(i));
    const add = (count, s) => { for (let i = 0; i < count; i++) rows.push({ group: name, n: 1, s }); };
    add(right.size + mcRight.size, 1);
    add(needs.length + mcNeeds.length, 0);
    for (const g of Object.values(obj(p.scenarioGrades))) if (GRADE[g?.verdict] !== undefined) rows.push({ group: name, n: 1, s: GRADE[g.verdict] });
  }
  return rows;
}

/** Exam simulations (ekab.examsim.history.v1): finished simulations, not questions. */
export function examSimSummary(history) {
  const runs = (Array.isArray(history) ? history : []).filter(h => h && typeof h.type === 'string');
  const graded = runs.filter(h => Number.isFinite(h.grade));
  const passed = runs.filter(h => (Number.isFinite(h.grade) ? h.grade >= 10 : h.passed === true)).length;
  const last = runs[runs.length - 1] || null;
  return { runs: runs.length, passed, avgGrade: graded.length ? graded.reduce((a, h) => a + h.grade, 0) / graded.length : null, last };
}
