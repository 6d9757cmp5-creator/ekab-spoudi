/* ΕΚΑΒ Σπουδή — Εσύ: a live view of the student's own data on this device (and synced devices).
   Top: what matters now (next step, study streak, days to the exam, answers waiting for grading).
   Middle: progress in four equal squares. Lower: details (four weeks of study, last SAEK test, what to repeat).
   Read-only: nothing here writes grades, notes or progress. Updates live when data changes in another tab,
   after a cloud sync, and when the page comes back into view. */
import { canonicalLearnerProfile } from './atla/student/profile.mjs';
import { parseExams, nextExam, daysUntil, EXAM_TYPES } from './services/study-plan/plan.mjs';

const $ = id => document.getElementById(id);
const fmt = n => new Intl.NumberFormat('el-GR').format(Math.max(0, Math.trunc(Number(n) || 0)));
const pct = (n, total) => Math.max(0, Math.min(100, total ? Number(n) / total * 100 : 0));
const json = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; } catch { return fallback; } };
const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* numbers count up to their value (once per change) */
function countTo(el, value, total) {
  const text = total == null ? fmt(value) : fmt(value) + ' / ' + fmt(total);
  if (el.dataset.v === text) return; el.dataset.v = text;
  if (reduced || !value) { el.textContent = text; return; }
  const start = performance.now(), dur = 700;
  const step = t => { const k = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - k, 3), n = Math.round(value * e);
    el.textContent = total == null ? fmt(n) : fmt(n) + ' / ' + fmt(total); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function streak(days) {
  const set = new Set(days); let n = 0; const d = new Date();
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1); // today not studied yet: the streak is still alive until tonight
  while (set.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function render() {
  const profile = canonicalLearnerProfile(localStorage, { scheduler: window.EkabStudyScheduler || null });
  const s = profile.stats;
  const days = Array.isArray(json('ekab.study.days.v1', [])) ? json('ekab.study.days.v1', []) : [];
  const today = dayKey(new Date());

  /* greeting */
  const h = new Date().getHours();
  $('youHello').textContent = h < 12 ? 'Καλημέρα' : h < 18 ? 'Καλό απόγευμα' : 'Καλησπέρα';

  /* next step */
  const active = s.saek.read + s.saek.attempted + s.eoppep.read + s.eoppep.attempted > 0;
  const pick = profile.recommendation, link = $('nextLink');
  if (active && pick) {
    $('nextTitle').textContent = pick.label;
    $('nextDescription').textContent = pick.source === 'due-review' ? 'Έχεις επανάληψη ΕΟΠΠΕΠ που εκκρεμεί.' :
      pick.source === 'resume' ? 'Συνέχισε από εκεί που σταμάτησες.' :
      pick.source === 'historical-errors' ? 'Ερωτήσεις ΣΑΕΚ που θέλουν επανάληψη.' : 'Το επόμενο βήμα με βάση την πρόοδό σου.';
    link.href = pick.href; link.textContent = 'Συνέχεια';
  } else {
    $('nextTitle').textContent = 'Ξεκίνα από ένα μάθημα';
    $('nextDescription').textContent = 'Δεν υπάρχει ακόμη πρόοδος σε αυτή τη συσκευή.';
    link.href = 'study.html'; link.textContent = 'Μελέτη';
  }

  /* streak + this week */
  const n = streak(days);
  countTo($('youStreak'), n);
  $('youStreakSub').textContent = n === 1 ? 'ημέρα στη σειρά' : 'ημέρες στη σειρά';
  const week = $('youWeek'); week.replaceChildren();
  const monday = new Date(); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  ['Δ', 'Τ', 'Τ', 'Π', 'Π', 'Σ', 'Κ'].forEach((l, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i); const k = dayKey(d);
    const dot = document.createElement('span'); dot.className = 'b-wk' + (days.includes(k) ? ' on' : '') + (k === today ? ' today' : '');
    dot.title = d.toLocaleDateString('el-GR', { weekday: 'long', day: 'numeric', month: 'long' }); dot.textContent = l; week.append(dot);
  });

  /* exam countdown */
  const exams = parseExams(localStorage.getItem('ekab.study.exams.v1'));
  const next = nextExam(exams, Object.keys(EXAM_TYPES));
  const examTile = $('youExam');
  if (next) {
    const left = daysUntil(next.date);
    countTo($('youExamN'), left);
    $('youExamSub').textContent = (left === 1 ? 'ημέρα ως ' : 'ημέρες ως ') + EXAM_TYPES[next.type].replace('Εξετάσεις ', '');
    examTile.classList.toggle('soon', left <= 14);
  } else {
    $('youExamN').textContent = '—'; $('youExamN').dataset.v = '';
    $('youExamSub').textContent = 'Βάλε ημερομηνία εξέτασης';
    examTile.classList.remove('soon');
  }

  /* answers waiting for AI grading */
  const queue = json('ekab.ai.queue.v1', []);
  const waiting = Array.isArray(queue) ? queue.length : 0;
  countTo($('youQueue'), waiting);
  $('youQueueSub').textContent = waiting ? (waiting === 1 ? 'απάντηση σε αναμονή' : 'απαντήσεις σε αναμονή') : 'όλες αξιολογημένες';
  $('youQueueTile').classList.toggle('wait', waiting > 0);

  /* progress squares */
  for (const [num, bar, value, total] of [
    ['saekRead', 'saekBar', s.saek.read, s.saek.readTotal],
    ['eopRead', 'eopReadBar', s.eoppep.read, s.eoppep.readTotal],
    ['saekAttempted', 'saekAttemptedBar', s.saek.attempted, s.saek.readTotal],
    ['eopAttempted', 'eopAttemptedBar', s.eoppep.attempted, s.eoppep.readTotal]
  ]) { countTo($(num), value, total); $(bar).style.setProperty('--pct', pct(value, total) + '%'); }

  /* details: four weeks of study */
  const grid = $('youMonth'); grid.replaceChildren();
  const startDay = new Date(); startDay.setDate(startDay.getDate() - 27);
  let studied = 0;
  for (let i = 0; i < 28; i++) {
    const d = new Date(startDay); d.setDate(startDay.getDate() + i); const k = dayKey(d), on = days.includes(k); if (on) studied++;
    const c = document.createElement('span'); c.className = 'b-day' + (on ? ' on' : '') + (k === today ? ' today' : '');
    c.title = d.toLocaleDateString('el-GR', { weekday: 'short', day: 'numeric', month: 'short' }) + (on ? ' · μελέτη' : ''); grid.append(c);
  }
  $('youMonthSub').textContent = studied ? studied + ' από 28 ημέρες με μελέτη' : 'Καμία ημέρα μελέτης ακόμη τις τελευταίες 4 εβδομάδες';

  /* details: last SAEK test */
  const runs = json('ekab.saek.exams.v1', {})?.runs;
  const last = Array.isArray(runs) && runs.length ? runs[runs.length - 1] : null;
  const lt = $('youLast');
  if (last && last.count) {
    lt.hidden = false;
    const when = new Date(last.date).toLocaleDateString('el-GR', { day: 'numeric', month: 'long' });
    $('youLastSub').textContent = when + ' · ' + fmt(last.answered) + ' από ' + fmt(last.count) + ' απαντήσεις' + (last.pending ? ' · ' + fmt(last.pending) + ' σε αναμονή' : '');
    const tot = Math.max(1, last.count);
    $('youLastBar').innerHTML = '';
    for (const [k, cls, label] of [['correct', 'ok', 'Σωστές'], ['partial', 'mid', 'Μερικώς'], ['incorrect', 'bad', 'Λάθος']]) {
      const v = Number(last[k]) || 0; if (!v) continue;
      const seg = document.createElement('i'); seg.className = cls; seg.style.width = (v / tot * 100) + '%'; seg.title = label + ': ' + v; $('youLastBar').append(seg);
    }
    $('youLastLegend').textContent = 'Σωστές ' + fmt(last.correct) + ' · Μερικώς ' + fmt(last.partial) + ' · Λάθος ' + fmt(last.incorrect);
  } else lt.hidden = true;

  /* details: what to repeat */
  const u = profile.understanding;
  const saekR = u.saekNeedsReview.length, eopR = u.eopNeedsReview.length;
  $('youRepeat').hidden = !(saekR || eopR);
  $('youRepeatSaek').textContent = fmt(saekR); $('youRepeatEop').textContent = fmt(eopR);
  $('youRepeatSaekRow').hidden = !saekR; $('youRepeatEopRow').hidden = !eopR;
}

render();
let t = 0; const again = () => { clearTimeout(t); t = setTimeout(render, 120); };
window.addEventListener('storage', e => { if (!e.key || e.key.startsWith('ekab')) again(); });
window.addEventListener('ekab:cloud-applied', again);
document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
setInterval(() => { if (!document.hidden) render(); }, 60000); // greeting, today and countdown stay current
