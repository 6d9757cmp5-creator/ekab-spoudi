/* ΕΚΑΒ Σπουδή — Εσύ: a live view of the student's own data on this device (and synced devices).
   Top: what matters now (next step, study streak, days to the exam, answers waiting for grading).
   Middle: progress in four equal squares. Lower: details (four weeks of study, last SAEK test, what to repeat).
   Read-only: nothing here writes grades, notes or progress. Updates live when data changes in another tab,
   after a cloud sync, and when the page comes back into view. */
import { canonicalLearnerProfile } from '../../atla/student/profile.mjs';
const PROGRESS_BASE=new URL('../../',import.meta.url);
import { parseExams, nextExam, daysUntil, EXAM_TYPES } from '../../services/study-plan/plan.mjs';
import * as SEC from '../../services/learning-model/sections.mjs';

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
    link.href = 'pages/study/study.html'; link.textContent = 'Μελέτη';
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

/* ---- Models: success odds, ability, memory, trend, projection, courses (services/learning-model/model.js) ---- */
const M = window.EkabLearningModel;
const PASS_KEY = 'ekab.you.pass.v1';
let saekBank = null;
const passRatio = () => { const v = Number(localStorage.getItem(PASS_KEY)); return [0.5, 0.6, 0.7].includes(v) ? v : 0.5; };
const pctTxt = x => Math.round(x * 100) + '%';
const eopIds = [...Array.from({ length: 105 }, (_, i) => 'EOP-A-' + String(i + 1).padStart(3, '0')), ...Array.from({ length: 209 }, (_, i) => 'EOP-B-' + String(i + 1).padStart(3, '0'))];
const MIN_EVIDENCE = 6; // answers before the odds are shown

function ring(el, value) { const C = 2 * Math.PI * 52; el.style.strokeDasharray = C; el.style.strokeDashoffset = C * (1 - value); el.classList.toggle('lo', value < 0.5); el.classList.toggle('mid', value >= 0.5 && value < 0.75); }

function showOdds(key, items) {
  const ab = M.ability(items), f = M.forecast(items, ab, { n: 20, passRatio: passRatio() });
  const answered = items.reduce((a, i) => a + (i.n > 0 ? 1 : 0), 0), attempts = items.reduce((a, i) => a + i.n, 0);
  const card = $('odds' + key);
  if (!f || attempts < MIN_EVIDENCE) {
    $('pass' + key).textContent = '—'; { const C = 2 * Math.PI * 52, r = $('ring' + key); r.style.strokeDasharray = C; r.style.strokeDashoffset = C; }
    $('exp' + key).textContent = `Απάντησε ${MIN_EVIDENCE - attempts > 0 ? MIN_EVIDENCE - attempts : MIN_EVIDENCE} ακόμη ερωτήσεις για εκτίμηση.`;
    for (const k of ['theta', 'cov', 'mast', 'mem']) $(k + key).textContent = '—';
    card.classList.add('empty'); return { ab, f: null };
  }
  card.classList.remove('empty');
  $('pass' + key).textContent = pctTxt(f.pPass);
  ring($('ring' + key), f.pPass);
  $('exp' + key).textContent = `Αναμενόμενη βαθμολογία ${pctTxt(f.expected)} (${pctTxt(f.lo)}–${pctTxt(f.hi)}) · βάση ${f.threshold}/${f.n}`;
  $('theta' + key).textContent = (ab.theta >= 0 ? '+' : '−') + Math.abs(ab.theta).toFixed(2) + ' ± ' + ab.se.toFixed(2);
  $('cov' + key).textContent = pctTxt(f.seen / f.total) + ` · ${f.seen}/${f.total}`;
  $('mast' + key).textContent = pctTxt(f.mastered / f.total) + ` · ${f.mastered}`;
  $('mem' + key).textContent = f.seen ? pctTxt(f.memory) + (f.fading ? ` · ${f.fading} σβήνουν` : '') : '—';
  $('barCov' + key).style.width = (f.seen / f.total * 100) + '%';
  $('barMast' + key).style.width = (f.mastered / f.total * 100) + '%';
  return { ab, f };
}

function dayKeyOf(t) { return dayKey(new Date(t)); }
function trend(saekRuns, eopRecords) {
  const per = {}; const add = (k, s, n) => { (per[k] ||= { s: 0, n: 0 }); per[k].s += s; per[k].n += n; };
  for (const r of saekRuns || []) if (r && r.date && r.answered) add(dayKeyOf(r.date), (+r.correct || 0) + 0.5 * (+r.partial || 0), (+r.correct || 0) + (+r.partial || 0) + (+r.incorrect || 0));
  const S = { correct: 1, assisted: 0.5, incorrect: 0 };
  for (const rec of Object.values(eopRecords || {})) for (const e of (rec?.reviewHistory || [])) if (e && S[e.result] !== undefined) add(e.localDay || dayKeyOf(Date.parse(e.at)), S[e.result], 1);
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(per[dayKey(d)] || { s: 0, n: 0 }); }
  const sum = a => a.reduce((x, d) => ({ s: x.s + d.s, n: x.n + d.n }), { s: 0, n: 0 });
  return { days, last: sum(days.slice(7)), prev: sum(days.slice(0, 7)) };
}

function spark(svg, days) {
  const pts = days.map((d, i) => [i / 13 * 140, d.n ? 38 - (d.s / d.n) * 34 : null]);
  const seg = pts.filter(p => p[1] !== null);
  svg.innerHTML = '<line x1="0" y1="21" x2="140" y2="21" class="b-spark-mid"/>' + (seg.length > 1 ? `<polyline points="${seg.map(p => p.join(',')).join(' ')}"/>` : '') + seg.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="2.2"/>`).join('');
}

async function renderModel() {
  if (!M) return;
  for (const b of document.querySelectorAll('[data-pass]')) b.setAttribute('aria-checked', String(Number(b.dataset.pass) === passRatio()));
  if (!saekBank) { try { saekBank = (await (await fetch(new URL('saek-exams-bank.json',PROGRESS_BASE).href)).json()).items || []; } catch { saekBank = []; } }
  const saekStore = json('ekab.saek.exams.v1', {}) || {}, eopStore = json('ekab-eoppep-official-v15', {}) || {};
  const readSet = new Set(); try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), m = /^ekab\.saek\.read\.v1\.(\d\d)\.(\d+)$/.exec(k || ''); if (m && localStorage.getItem(k) === '1') readSet.add(m[1] + '.' + m[2]); } } catch {}
  const sItems = M.saekItems(saekBank, saekStore.history || {}, readSet), eItems = M.eoppepItems(eopIds, eopStore);
  const S = saekBank.length ? showOdds('Saek', sItems) : { f: null }, E = showOdds('Eop', eItems);

  /* memory across both */
  const seen = [...(S.f?.states || []), ...(E.f?.states || [])].filter(x => x.seen);
  if (seen.length) {
    const avg = seen.reduce((a, x) => a + x.R, 0) / seen.length;
    $('youMemPct').textContent = pctTxt(avg);
    const buckets = [0, 0, 0, 0]; for (const x of seen) buckets[x.R < 0.5 ? 0 : x.R < 0.7 ? 1 : x.R < 0.9 ? 2 : 3]++;
    const max = Math.max(...buckets, 1);
    $('youMemHist').innerHTML = buckets.map((b, i) => `<i class="h${i}" style="--h:${(b / max * 100).toFixed(0)}%" title="${['<50%', '50–70%', '70–90%', '≥90%'][i]}: ${b}"></i>`).join('');
    const fading = buckets[0] + buckets[1];
    $('youMemLegend').textContent = fading ? `${fading} ${fading === 1 ? 'ερώτηση θέλει' : 'ερωτήσεις θέλουν'} επανάληψη σύντομα` : 'Όλα κρατιούνται καλά στη μνήμη';
  } else { $('youMemPct').textContent = '—'; $('youMemHist').innerHTML = ''; $('youMemLegend').textContent = 'Μετά τις πρώτες απαντήσεις'; }

  /* trend */
  const t = trend(saekStore.runs, eopStore);
  if (t.last.n || t.prev.n) {
    $('youTrendPct').textContent = t.last.n ? pctTxt(t.last.s / t.last.n) : '—';
    const diff = t.last.n && t.prev.n ? Math.round((t.last.s / t.last.n - t.prev.s / t.prev.n) * 100) : null;
    $('youTrendSub').textContent = diff === null ? `σωστές τις τελευταίες 7 ημέρες · ${t.last.n} απαντήσεις` : `${diff >= 0 ? '+' : '−'}${Math.abs(diff)} μονάδες από την προηγούμενη εβδομάδα`;
    $('youTrend').classList.toggle('up', diff > 0); $('youTrend').classList.toggle('down', diff < 0);
  } else { $('youTrendPct').textContent = '—'; $('youTrendSub').textContent = 'Μετά από μερικές ημέρες εξάσκησης'; }
  spark($('youSpark'), t.days);

  /* exam day: forecast on the exam date if you keep your pace vs. if you stop now, and the pace needed for 80% */
  const exams = parseExams(localStorage.getItem('ekab.study.exams.v1')), next = nextExam(exams, Object.keys(EXAM_TYPES));
  const total = sItems.length + eItems.length, seenNow = sItems.filter(i => i.n).length + eItems.filter(i => i.n).length;
  const days = json('ekab.study.days.v1', []) || [], recent = days.filter(d => (Date.now() - Date.parse(d + 'T12:00:00')) / M.DAY <= 28).length;
  const pool = next ? (next.type === 'saek' ? { items: sItems, ab: S.ab, name: 'ΣΑΕΚ' } : next.type === 'eoppep-theory' ? { items: eItems, ab: E.ab, name: 'ΕΟΠΠΕΠ' } : null) : null;
  if (next && pool && pool.ab && pool.items.some(i => i.n)) {
    const examAt = Date.parse(next.date + 'T09:00:00'), left = daysUntil(next.date), seenPool = pool.items.filter(i => i.n).length;
    const pace = days.length ? (seenPool / days.length) * (recent / 28) : 0; // new questions per calendar day, at your recent rhythm
    const fe = M.forecastExam(pool.items, pool.ab, { examAt, pace, passRatio: passRatio() });
    const rp = M.requiredPace(pool.items, pool.ab, { examAt, passRatio: passRatio(), target: 0.8 });
    $('youProjPct').textContent = pctTxt(fe.keep.pPass);
    $('youProjSub').textContent = `πιθανότητα επιτυχίας ${pool.name} σε ${left} ${left === 1 ? 'ημέρα' : 'ημέρες'} με τον ρυθμό σου (${pace.toFixed(1)} νέες/ημέρα) · ${pctTxt(fe.stop.pPass)} αν σταματήσεις τώρα`;
    $('youProjNeed').textContent = rp.pace === 0 ? 'Με επαναλήψεις αρκεί για 80%.' : rp.reachable ? `Για 80%: ${rp.pace} νέες ερωτήσεις την ημέρα, με επανάληψη όσων σβήνουν.` : 'Το 80% δεν φτάνεται ως την εξέταση· δώσε προτεραιότητα στις αδύναμες ενότητες.';
    $('youProjBar').style.setProperty('--pct', (fe.keep.pPass * 100) + '%');
    $('youProjection').classList.toggle('lo', fe.keep.pPass < 0.5);
  } else {
    $('youProjPct').textContent = total ? pctTxt(seenNow / total) : '—';
    $('youProjSub').textContent = next ? 'κάλυψη ύλης σήμερα · η πρόβλεψη ξεκινά μετά τις πρώτες απαντήσεις' : 'κάλυψη ύλης σήμερα · βάλε ημερομηνία στο Ημερολόγιο για πρόβλεψη';
    $('youProjNeed').textContent = '';
    $('youProjBar').style.setProperty('--pct', (total ? seenNow / total * 100 : 0) + '%');
  }

  /* self-check of the model: each EOPPEP answer predicted only from earlier ones */
  const timeline = M.eoppepTimeline(eopStore), bt = M.backtest(timeline);
  if (bt.n >= 25 && bt.brier !== null) {
    const sk = Math.round(bt.skill * 100);
    $('youAccPct').textContent = sk > 0 ? '+' + sk + '%' : sk < 0 ? '−' + Math.abs(sk) + '%' : '0%';
    $('youAccSub').textContent = (sk >= 3 ? 'πιο ακριβείς προβλέψεις από έναν απλό μέσο όρο' : sk > -3 ? 'ίσες με έναν απλό μέσο όρο — οι απαντήσεις σου δεν δείχνουν ακόμη μοτίβο' : 'λιγότερο ακριβείς από έναν απλό μέσο όρο — οι εκτιμήσεις να διαβάζονται με επιφύλαξη') + ` · Brier ${bt.brier.toFixed(3)} σε ${bt.n} απαντήσεις`;
    $('youAccuracy').classList.toggle('good', sk >= 3);
    $('youAccBins').innerHTML = bt.calibration.map(c => `<span title="πρόβλεψη ${pctTxt(c.pred)} · έγινε ${pctTxt(c.actual)} (${c.n})"><i class="p" style="--h:${(c.pred * 100).toFixed(0)}%"></i><i class="a" style="--h:${(c.actual * 100).toFixed(0)}%"></i></span>`).join('');
    $('youAccLegend').textContent = 'γκρι: πρόβλεψη · μπλε: τι έγινε';
  } else { $('youAccPct').textContent = '—'; $('youAccSub').textContent = `Ο έλεγχος ακρίβειας ξεκινά μετά από 30 απαντήσεις ΕΟΠΠΕΠ (τώρα ${timeline.length})`; $('youAccBins').innerHTML = ''; $('youAccLegend').textContent = ''; }

  renderSections(saekStore, eopStore);

  /* courses: expected success now per SAEK course, weakest first */
  if (S.ab && sItems.length) {
    const by = {}; for (const it of sItems) { const st = M.itemState(it, M.thetaFor(it, S.ab)); (by[it.courseId] ||= { name: it.course, q: 0, n: 0, seen: 0 }); by[it.courseId].q += st.q; by[it.courseId].n++; if (st.seen) by[it.courseId].seen++; }
    // Only courses with at least one answered question: no score for material never studied.
    const rows = Object.entries(by).filter(([, v]) => v.seen > 0).map(([id, v]) => ({ id, name: v.name, q: v.q / v.n, cov: v.seen / v.n })).sort((a, b) => a.q - b.q);
    const lvl = q => q < 0.5 ? 'lvl-low' : q < 0.7 ? 'lvl-mid' : 'lvl-high'; // red / orange / green bar
    const li = r => `<li class="${lvl(r.q)}"><a href="saek-course-${r.id}.html"><span>${r.name}</span><b>${pctTxt(r.q)}</b><i style="--pct:${(r.q * 100).toFixed(0)}%"></i><small>κάλυψη ${pctTxt(r.cov)}</small></a></li>`;
    $('youCourseBars').innerHTML = rows.length ? rows.slice(0, 5).map(li).join('') : '<li class="b-course-empty"><small>Δεν έχεις απαντήσει ακόμη ερωτήσεις ΣΑΕΚ. Τα μαθήματα εμφανίζονται εδώ μόλις ξεκινήσεις.</small></li>';
    const more = $('youCourseAll')?.closest('details'); if (more) more.hidden = rows.length <= 5;
    $('youCourseAll').innerHTML = rows.slice(5).map(li).join('');
    const go = $('youWeakGo'); if (go) go.hidden = true; if (go && rows.length) { go.href = `saek-exams.html?course=${encodeURIComponent(rows[0].id)}`; go.hidden = false; }
  }
}
/* Per section: what you know and where (services/learning-model/sections.mjs), weakest first; untouched sections last. */
function renderSections(saekStore, eopStore) {
  const list = $('youSectionBars'); if (!list) return;
  const now = Date.now();
  const sections = [
    SEC.summarize({ id: 'saek', name: 'Τράπεζα ΣΑΕΚ', href: 'saek-exams.html', total: saekBank.length, rows: SEC.saekRows(M, saekBank, saekStore.history, now) }),
    SEC.summarize({ id: 'eoppep', name: 'ΕΟΠΠΕΠ', href: 'theory.html?mode=exam&section=practice', total: eopIds.length, rows: SEC.eoppepRows(M, eopIds, eopStore, now) }),
    SEC.summarize({ id: 'gs', name: 'Διεθνές πρότυπο διασώστη', href: 'global-standard.html', total: SEC.GS_TOTAL, rows: SEC.globalStandardRows(M, json('ekab.gs.answers.v1', {}), now) }),
    SEC.summarize({ id: 'pharma', name: 'Σενάρια φαρμάκων', href: 'farmaka.html#clinicalThinking', total: SEC.PHARMA_TOTAL, rows: SEC.pharmaRows(M, json('ekab.pharma.adaptive.v1', {}), now) }),
    SEC.summarize({ id: 'seminars', name: 'Σεμινάρια και αλγόριθμοι', href: 'seminar-prep.html', total: Object.keys(SEC.SEMINARS).length * SEC.SEMINAR_ITEMS, rows: SEC.seminarRows(json('ekab.seminar-prep.local.v1', {})) })
  ].sort((a, b) => (a.pct === null) - (b.pct === null) || (a.pct ?? 0) - (b.pct ?? 0));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lvl = q => q < 0.5 ? 'lvl-low' : q < 0.7 ? 'lvl-mid' : 'lvl-high';
  list.innerHTML = sections.map(s => {
    if (s.pct === null) return `<li><a href="${esc(s.href)}"><span>${esc(s.name)}</span><b>—</b><i style="--pct:0%"></i><small>Δεν έχεις απαντήσει ακόμη · ${fmt(s.total)} ερωτήσεις</small></a></li>`;
    const bits = [`${fmt(s.answered)}/${fmt(s.total)} απαντημένες`];
    if (s.memory !== null) bits.push(`μνήμη ${pctTxt(s.memory)}`);
    if (s.due) bits.push(`${fmt(s.due)} για επανάληψη`);
    if (s.weakest) bits.push(`πιο αδύναμο: ${esc(s.weakest.group)} (${pctTxt(s.weakest.pct)})`);
    return `<li class="${lvl(s.pct)}"><a href="${esc(s.href)}"><span>${esc(s.name)}</span><b>${pctTxt(s.pct)}</b><i style="--pct:${(s.pct * 100).toFixed(0)}%"></i><small>${bits.join(' · ')}</small></a></li>`;
  }).join('');
  const sim = SEC.examSimSummary(json('ekab.examsim.history.v1', []));
  $('youSimLine').textContent = sim.runs ? `Προσομοιώσεις εξετάσεων: ${fmt(sim.runs)} · πέρασες ${fmt(sim.passed)}` + (sim.avgGrade !== null ? ` · μέσος βαθμός ${sim.avgGrade.toFixed(1).replace('.', ',')}/20` : '') : 'Προσομοιώσεις εξετάσεων: καμία ακόμη';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pass]'); if (!b) return; try { localStorage.setItem(PASS_KEY, b.dataset.pass); } catch {} renderModel(); });
renderModel();
const _again2 = () => { clearTimeout(window.__youModelT); window.__youModelT = setTimeout(renderModel, 150); };
window.addEventListener('storage', e => { if (!e.key || e.key.startsWith('ekab')) _again2(); });
window.addEventListener('ekab:cloud-applied', _again2);
document.addEventListener('visibilitychange', () => { if (!document.hidden) _again2(); });
