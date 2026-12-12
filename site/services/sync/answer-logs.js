/* Answer logs synced across devices: global standard (a:gs) and pharmacology cases (a:pharma).
   Each is one sync key holding {questionId: record}. Records keep a short answer timeline ev = [[time, 1|0]].
   Merging always unions the two timelines, so a device that had not yet received the other device's
   answers never erases them; a reset is a null tombstone, as for other keys. No network, no logs. */
/* a:gs room: 401 questions + 41 path markers today, with space for the lessons still to be added to the
   global standard, so the limit does not have to change again (an older app rejects values over its limit). */
export const ANSWER_LOGS = Object.freeze({
  'a:gs': { storage: 'ekab.gs.answers.v1', max: 2000, chars: 1000000 },
  'a:pharma': { storage: 'ekab.pharma.adaptive.v1', max: 200, chars: 150000 },
});
const plain = v => v && typeof v === 'object' && !Array.isArray(v);
const idOk = id => /^[A-Za-z0-9][\w.-]{0,63}$/.test(id);
const timeOk = t => Number.isSafeInteger(t) && t >= 0 && t <= 4102444800000;
const count = n => Number.isSafeInteger(n) && n >= 0 && n < 100000;
const evOk = ev => Array.isArray(ev) && ev.length <= 24 && ev.every(e => Array.isArray(e) && e.length === 2 && timeOk(e[0]) && (e[1] === 0 || e[1] === 1));
const text = (s, n) => typeof s === 'string' && s.length <= n;

function recordOk(key, r) {
  if (!plain(r)) return false;
  if (key === 'a:gs') return Object.keys(r).every(k => k === 'g' || k === 'ev') && text(r.g ?? '', 200) && evOk(r.ev);
  const fields = ['attempts', 'correct', 'streak', 'ev', 'topic', 'lastAt', 'dueAt'];
  return Object.keys(r).every(k => fields.includes(k)) && count(r.attempts) && count(r.correct) && r.correct <= r.attempts
    && (r.streak === undefined || count(r.streak)) && (r.ev === undefined || evOk(r.ev))
    && (r.topic === undefined || text(r.topic, 200))
    && (r.lastAt === undefined || timeOk(r.lastAt)) && (r.dueAt === undefined || timeOk(r.dueAt));
}

export function validAnswerLog(key, value) {
  const spec = ANSWER_LOGS[key];
  if (!spec || !plain(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > spec.max) return false;
  try { if (JSON.stringify(value).length > spec.chars) return false } catch { return false }
  return entries.every(([id, r]) => idOk(id) && recordOk(key, r));
}

/** Local → sync values. Invalid single records are left out (kept on the device), never thrown. */
export function readAnswerLogValues() {
  const out = {};
  for (const [key, spec] of Object.entries(ANSWER_LOGS)) {
    let raw; try { raw = JSON.parse(localStorage.getItem(spec.storage) || 'null') } catch { continue }
    if (!plain(raw)) continue;
    const clean = Object.fromEntries(Object.entries(raw).filter(([id, r]) => idOk(id) && recordOk(key, r)).slice(0, spec.max));
    if (Object.keys(clean).length && validAnswerLog(key, clean)) out[key] = clean;
  }
  return out;
}

/** Sync values → local. A missing key (reset elsewhere) clears the synced records. Local records that
    cannot be synced (they were never sent) are always kept, so applying cloud data never loses them. */
export function applyAnswerLogValues(values) {
  for (const [key, spec] of Object.entries(ANSWER_LOGS)) {
    const v = values[key];
    if (v !== undefined && !validAnswerLog(key, v)) throw Error('invalid-cloud-answer-data');
    let raw; try { raw = JSON.parse(localStorage.getItem(spec.storage) || 'null') } catch { raw = null }
    const keep = plain(raw) ? Object.fromEntries(Object.entries(raw).filter(([id, r]) => !(idOk(id) && recordOk(key, r)))) : {};
    const next = { ...keep, ...(v || {}) };
    if (Object.keys(next).length) localStorage.setItem(spec.storage, JSON.stringify(next));
    else localStorage.removeItem(spec.storage);
  }
}

const unionEv = (a = [], b = []) =>
  [...new Map([...a, ...b].map(e => [e[0] + ':' + e[1], e])).values()].sort((x, y) => x[0] - y[0] || x[1] - y[1]).slice(-24);

function mergeRecord(key, a, b) {
  if (!a) return b; if (!b) return a;
  const ev = unionEv(a.ev, b.ev);
  if (key === 'a:gs') return { g: (b.g || a.g || ''), ev };
  const newer = (b.lastAt || 0) >= (a.lastAt || 0) ? b : a;
  const out = { ...newer, ev,
    attempts: Math.max(a.attempts, b.attempts, ev.length),
    correct: Math.max(a.correct, b.correct, ev.filter(e => e[1] === 1).length) };
  out.correct = Math.min(out.correct, out.attempts);
  if (!out.ev.length) delete out.ev;
  return out;
}

/** Union of two logs, record by record. Deterministic and order-independent for the timelines. */
export function mergeAnswerLog(key, a, b) {
  const out = { ...a };
  for (const [id, r] of Object.entries(b)) out[id] = mergeRecord(key, out[id], r);
  const max = ANSWER_LOGS[key].max;
  const ids = Object.keys(out);
  if (ids.length > max) {
    const last = r => Math.max(r.lastAt || 0, ...(r.ev || []).map(e => e[0]));
    ids.sort((x, y) => last(out[y]) - last(out[x])).slice(max).forEach(id => delete out[id]);
  }
  return out;
}
