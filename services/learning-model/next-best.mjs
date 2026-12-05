/* Home: the SAEK course where 15 minutes of study raise the chance of passing the most.
 * For each course, the model is asked "what if this course's chapters were read and its fading answers refreshed?"
 * (unseen questions: not-opened → read shift; seen ones: memory back to ≥ 0.9). The gain in pass probability of a
 * 20-question SAEK exam is the benefit. Shown only after a few answers; read-only. */
const M = window.EkabLearningModel;
const box = document.getElementById('next-best');
async function run() {
  if (!M || !box) return;
  let hist = {}; try { hist = JSON.parse(localStorage.getItem('ekab.saek.exams.v1') || '{}').history || {}; } catch {}
  const bank = (await (await fetch('saek-exams-bank.json')).json()).items || [];
  const read = new Set(); try { for (let i = 0; i < localStorage.length; i++) { const m = /^ekab\.saek\.read\.v1\.(\d\d)\.(\d+)$/.exec(localStorage.key(i) || ''); if (m && localStorage.getItem(localStorage.key(i)) === '1') read.add(m[1] + '.' + m[2]); } } catch {}
  const items = M.saekItems(bank, hist, read);
  if (items.reduce((a, i) => a + i.n, 0) < 6) { box.hidden = true; return; }
  const ab = M.ability(items), base = M.forecast(items, ab, { n: 20 }).pPass;
  const courses = [...new Set(items.map(i => i.courseId))];
  let best = null;
  for (const c of courses) {
    const after = M.forecast(items, ab, { n: 20, assume: (it, st, th) => {
      if (it.courseId !== c) return st;
      if (!st.seen) return { ...st, q: M.sigmoid(th - it.b - M.GAP_READ) };
      return st.R < 0.9 ? { ...st, q: 0.9 * st.p + 0.1 * M.sigmoid(th - it.b - M.GAP_READ) } : st;
    } }).pPass;
    const gain = after - base;
    if (!best || gain > best.gain) best = { c, gain, name: items.find(i => i.courseId === c).course };
  }
  if (!best || best.gain < 0.005) { box.hidden = true; return; }
  const next = [...Array(60).keys()].map(n => n + 1).find(n => !read.has(best.c + '.' + n)) || 1;
  box.hidden = false;
  box.querySelector('#nb-name').textContent = best.name;
  box.querySelector('#nb-gain').textContent = '+' + Math.max(1, Math.round(best.gain * 100)) + '%';
  box.href = new URL(`pages/study/saek-course-${best.c}.html#lesson-${next}`, new URL('../../', import.meta.url)).href;
}
run().catch(() => { if (box) box.hidden = true; });
