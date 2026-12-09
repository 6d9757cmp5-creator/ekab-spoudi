// One grading rule for every AI model: the reference answer is split into a few key points, the model only
// says for each point whether the student's answer covers it ("present"), leaves it out ("missing") or
// contradicts it ("wrong"), and the verdict is computed here, the same way whichever model answered.
// The same answer to the same question is remembered, so it always gets the same result.

export const POINT_STATUS = ['present', 'missing', 'wrong'];

// Key points of a reference: explicit criteria when the rubric has them, otherwise its sentences and
// "·"/";" clauses (2–6 points, very short fragments merged into the previous one).
export function keyPoints(reference, criteria, max = 6) {
  if (Array.isArray(criteria) && criteria.length) return criteria.map(String).map(s => s.trim()).filter(Boolean).slice(0, max);
  const parts = String(reference || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.;·!?])\s+|\n+/)
    .map(s => s.replace(/^[-–•\d.)\s]+/, '').trim())
    .filter(Boolean);
  const out = [];
  for (const p of parts) {
    if (out.length && p.length < 25) out[out.length - 1] += ' ' + p;
    else out.push(p);
  }
  if (out.length > 6) { const merged = out.slice(0, 5); merged.push(out.slice(5).join(' ')); return merged; }
  return out.length ? out : [String(reference || '').trim()].filter(Boolean);
}

// Fixed rule, adaptive to the student's level (1 beginner → 3 advanced, from their own past grades):
// a clinically critical error or a contradicted point is never "correct"; "correct" needs 60% / 80% / all of the
// key points; "partial" needs 30% / 40% / 50%. A model that could not read the answer keeps "uncertain".
export const LEVEL_RULES = { 1: { correct: 0.6, partial: 0.3 }, 2: { correct: 0.8, partial: 0.4 }, 3: { correct: 1, partial: 0.5 } };
export function clampLevel(level) { const n = Math.round(Number(level)); return n >= 1 && n <= 3 ? n : 1; }
function judgements(points, count) {
  const status = new Map();
  for (const p of Array.isArray(points) ? points : []) {
    const i = Number(p?.point);
    if (Number.isInteger(i) && i >= 1 && i <= count && POINT_STATUS.includes(p?.status)) status.set(i, p.status);
  }
  return status;
}
// True when the model judged every key point, so the verdict comes from the fixed rule and not from the model.
export function judgedEveryPoint(points, count) {
  return !count || judgements(points, count).size === count;
}
export function decideVerdict(points, count, criticalError, modelVerdict, level = 3) {
  if (modelVerdict === 'uncertain') return 'uncertain';
  if (criticalError) return 'incorrect';
  if (!count) return modelVerdict;
  const status = judgements(points, count);
  if (status.size < count) return modelVerdict; // incomplete judgement: keep the model's own verdict
  const rule = LEVEL_RULES[clampLevel(level)];
  const present = [...status.values()].filter(s => s === 'present').length / count;
  const wrong = [...status.values()].some(s => s === 'wrong');
  if (!wrong && present >= rule.correct - 1e-9) return 'correct';
  if (present >= rule.partial - 1e-9) return 'partial';
  return 'incorrect';
}
// Key points still missing, to tell a beginner what makes a "correct" answer complete.
export function missingKeyPoints(points, keyPointTexts) {
  const status = judgements(points, keyPointTexts.length);
  return keyPointTexts.filter((_, i) => status.get(i + 1) !== 'present');
}

// Same answer → same key: lower case, no accents, no punctuation, single spaces.
export function normaliseAnswer(answer) {
  return String(answer || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export async function cacheKey(section, id, answer) {
  const data = new TextEncoder().encode(`${section}|${id}|${normaliseAnswer(answer)}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  const hex = [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
  return `https://grader.cache/v2/${hex}`;
}
