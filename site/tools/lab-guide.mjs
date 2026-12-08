/* ΕΚΑΒ Σπουδή — lab guide, shared by every skills lab.
 * 1. "Τι κάνεις εδώ": one card under the title with the goal, three steps and a Ξεκίνα button.
 * 2. One exercise at a time (skills labs): "Άσκηση 2 από 3" with step dots, ‹ Προηγούμενη / Επόμενη ›,
 *    and at the end "Επόμενη υποενότητα ›". Nothing is removed: the exercises are the lab's own, only paced.
 * 3. A "Τώρα:" line that always says what to do next.
 * Exposes window.EkabLabGuide.show(exerciseId) for the browser checks.
 */
const page = /anatomy-3d\/(index\.html)?$/.test(location.pathname) ? 'anatomy-3d' : location.pathname.split('/').pop();
const LABS = {
  'mentor-airway.html': { goal: 'Μαθαίνεις τον αεραγωγό με ασκήσεις πάνω σε εικόνες: αντιστοίχιση δομών, σωστή σειρά και σωστό/λάθος.', steps: ['Διάλεξε υποενότητα (ξεκίνα από την 1).', 'Λύσε την άσκηση και πάτα «Έλεγχος» — βλέπεις αμέσως τι ήταν σωστό και γιατί.', 'Πάτα «Επόμενη άσκηση». Στο τέλος περνάς στην επόμενη υποενότητα.'] },
  'mentor-auscultation.html': { goal: 'Ακούς πραγματικές ηχογραφήσεις αναπνοής και καρδιάς και μαθαίνεις να τις αναγνωρίζεις.', steps: ['Βάλε ακουστικά και διάλεξε υποενότητα.', 'Άκου κάθε απόσπασμα, διάλεξε τι ακούς και πάτα «Έλεγχος».', 'Διάβασε την εξήγηση και προχώρα στην επόμενη άσκηση.'] },
  'mentor-equipment.html': { goal: 'Αναγνωρίζεις τον εξοπλισμό του ασθενοφόρου από φωτογραφίες και μαθαίνεις τον έλεγχο και τη χρήση του.', steps: ['Διάλεξε υποενότητα.', 'Δες κάθε φωτογραφία, διάλεξε τι είναι και πάτα «Έλεγχος».', 'Προχώρα στην επόμενη άσκηση· στο τέλος στην επόμενη υποενότητα.'] },
  'mentor-vitals.html': { goal: 'Μετράς και ερμηνεύεις ζωτικά σημεία πάνω σε εκπαιδευτικό monitor με συνθετικά δεδομένα.', steps: ['Διάλεξε ζωτικό σημείο (π.χ. Σφυγμός).', 'Λύσε την άσκηση (π.χ. μέτρα τους παλμούς στη λωρίδα) και πάτα τον έλεγχο· το monitor δείχνει τα δεδομένα.', 'Συνέχισε στο «Έλεγχος» και στην «Παράδοση».'], start: '#vs-workspace .b-stepbar' },
  'mentor-handover.html': { start: '.b-stepbar', goal: 'Διαβάζεις ένα συνθετικό περιστατικό και εξασκείσαι στη σωστή καταγραφή και παράδοση του ασθενή.', steps: ['Διάλεξε περιστατικό και υποενότητα (ξεκίνα από την 1).', 'Διάβασε την αφήγηση και συμπλήρωσε τα στοιχεία· πάτα «Έλεγχος».', 'Προχώρα στην επόμενη υποενότητα, ως τη μεταβίβαση ευθύνης.'] },
  'anatomy-3d': { goal: 'Εξερευνάς το ανθρώπινο σώμα σε 3D και ελέγχεις τι θυμάσαι, με ελληνικές ονομασίες.', steps: ['Διάλεξε Σκελετός, Όργανα ή Συνδυασμός και σύρε πάνω στο σώμα για να το γυρίσεις· ροδέλα ή τσίμπημα για zoom, διπλό πάτημα για εστίαση.', 'Πάτα ένα σημείο ή γράψε στην αναζήτηση (π.χ. «καρδιά»): φωτίζεται και βλέπεις το όνομά του.', 'Πάτα «Αυτοέλεγχος»: σου δείχνει ένα σημείο και διαλέγεις το σωστό όνομα.'], start: '#anatomyViewport' },
  'mentor-ecg.html': { goal: 'Αναγνωρίζεις καρδιακούς ρυθμούς σε εκπαιδευτικό monitor και μετράς συχνότητα σε λωρίδα ΗΚΓ.', steps: ['Πάτα «Επόμενο περιστατικό» — εμφανίζεται ένας ρυθμός στο monitor.', 'Διάλεξε τον ρυθμό από τη λίστα και πάτα «Έλεγχος απάντησης».', 'Πιο κάτω: μέτρησε τα QRS στη λωρίδα 6 δευτερολέπτων.'], start: '#next-case,#ecg-advanced-frame' }
};
const cfg = LABS[page];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const INTRO_KEY = 'ekab.lab.intro.' + page;

function intro() {
  if (!cfg || document.querySelector('.b-labintro')) return;
  const title = document.querySelector('main .b-page-title, main h1'); if (!title) return;
  const card = el('section', 'b-labintro'); card.setAttribute('aria-label', 'Τι κάνεις εδώ');
  const head = el('div', 'b-labintro-head'); head.append(el('h2', '', 'Τι κάνεις εδώ'));
  const toggle = el('button', 'b-labintro-toggle', 'Απόκρυψη'); toggle.type = 'button'; head.append(toggle);
  const body = el('div', 'b-labintro-body');
  body.append(el('p', 'b-labintro-goal', cfg.goal));
  const ol = el('ol', 'b-labintro-steps'); cfg.steps.forEach(s => ol.append(el('li', '', s))); body.append(ol);
  const go = el('button', 'b-btn b-labintro-go', 'Ξεκίνα'); go.type = 'button'; body.append(go);
  card.append(head, body);
  (title.closest('header') || title).after(card);
  // Closed until the student asks for it («Πώς δουλεύει»); «Απόκρυψη» closes it again and the choice is remembered.
  let collapsed = true; try { collapsed = localStorage.getItem(INTRO_KEY) !== 'shown'; } catch {}
  const set = c => { card.classList.toggle('collapsed', c); toggle.textContent = c ? 'Πώς δουλεύει' : 'Απόκρυψη'; try { localStorage.setItem(INTRO_KEY, c ? 'hidden' : 'shown'); } catch {} };
  set(collapsed);
  toggle.addEventListener('click', () => set(!card.classList.contains('collapsed')));
  go.addEventListener('click', () => {
    set(true);
    const target = (cfg.start && document.querySelector(cfg.start)) || document.querySelector('.b-labnow') || document.querySelector('#sl-exercise,#hl-exercise,#vs-workspace,.vs-content');
    target?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    const f = target?.querySelector?.('select,input,button:not(.b-labstep)') || target; f?.focus?.({ preventScroll: true });
  });
}

/* --- one exercise at a time (skills labs: #sl-exercise > section.sl-ex) --- */
let current = 0;
function exercises() { return [...document.querySelectorAll('#sl-exercise > section.sl-ex')]; }
function topicButtons() { return [...document.querySelectorAll('#sl-topic-nav button')]; }
function show(i) {
  const list = exercises(); if (!list.length) return;
  current = Math.max(0, Math.min(list.length - 1, i));
  list.forEach((s, k) => { s.hidden = k !== current; });
  renderBar();
}
function labRecords() { try { return JSON.parse(localStorage.getItem('ekab.labs.v1') || '{}') || {}; } catch { return {}; } }
function renderBar() {
  const box = document.getElementById('sl-exercise'), list = exercises(); if (!box || !list.length) return;
  let top = box.querySelector(':scope > .b-labnow'), bottom = box.querySelector(':scope > .b-labnav');
  if (!top) { top = el('div', 'b-labnow'); box.prepend(top); }
  if (!bottom) { bottom = el('div', 'b-labnav'); box.append(bottom); }
  const sec = list[current], h = sec.querySelector('h3'), done = !!sec.querySelector('.sl-verdict');
  const topics = topicButtons(), ti = topics.findIndex(b => b.getAttribute('aria-current') === 'true');
  top.replaceChildren();
  const line = el('p', 'b-labnow-line');
  line.append(el('span', 'b-labnow-k', 'Άσκηση ' + (current + 1) + ' από ' + list.length), el('span', '', ti >= 0 ? ' · Υποενότητα ' + (ti + 1) + ' από ' + topics.length : ''));
  const dots = el('div', 'b-labsteps'); dots.setAttribute('role', 'tablist'); dots.setAttribute('aria-label', 'Ασκήσεις');
  const rec = labRecords(); list.forEach((s, k) => { const r = rec[page + '#' + s.dataset.exercise]; const b = el('button', 'b-labstep' + (k === current ? ' on' : '') + (s.querySelector('.sl-verdict') || (r && r.last === 1) ? ' done' : r ? ' weak' : ''), String(k + 1)); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === current)); b.setAttribute('aria-label', 'Άσκηση ' + (k + 1)); b.dataset.exercise = s.dataset.exercise || ''; b.addEventListener('click', () => show(k)); dots.append(b); });
  const now = el('p', 'b-labnow-do'); now.append(el('b', '', 'Τώρα: '), document.createTextNode(done ? 'δες την εξήγηση και πάτα «Επόμενη».' : (h ? h.textContent.replace(/^\d+\.\s*/, '') : 'λύσε την άσκηση') + ' Μετά πάτα «Έλεγχος».'));
  top.append(line, dots, now);
  bottom.replaceChildren();
  const prev = el('button', 'b-labnav-prev', '‹ Προηγούμενη'); prev.type = 'button'; prev.disabled = current === 0; prev.addEventListener('click', () => { show(current - 1); top.scrollIntoView({ block: 'nearest' }); });
  let next;
  if (current < list.length - 1) { next = el('button', 'b-btn' + (done ? '' : ' ghost'), 'Επόμενη άσκηση ›'); next.addEventListener('click', () => { show(current + 1); top.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); }
  else if (ti >= 0 && ti < topics.length - 1) { next = el('button', 'b-btn' + (done ? '' : ' ghost'), 'Επόμενη υποενότητα ›'); next.addEventListener('click', () => { topics[ti + 1].click(); }); }
  else { next = el('span', 'b-labnav-end', done ? 'Ολοκλήρωσες το εργαστήριο.' : ''); }
  if (next.tagName === 'BUTTON') next.type = 'button';
  bottom.append(prev, next);
}
function watchSkills(tries = 0) {
  const box = document.getElementById('sl-exercise');
  if (!box) { if (tries < 60 && document.querySelector('#sl-app,#sl-topic-nav,[id^="sl-"]')) setTimeout(() => watchSkills(tries + 1), 100); else if (tries < 60) setTimeout(() => watchSkills(tries + 1), 100); return; }
  if (box.dataset.guided) return; box.dataset.guided = '1';
  let last = '';
  const sync = () => {
    const list = exercises(); const sig = list.map(s => s.dataset.exercise).join(',');
    if (sig && sig !== last) { last = sig; let k = want ? list.findIndex(x => x.dataset.exercise === want) : -1;
      // adaptive start: the first exercise never done, else the one with the weakest last score (below 100%)
      if (k < 0) { const rec = labRecords(); const score = x => { const r = rec[page + '#' + x.dataset.exercise]; return r ? r.last : -1; };
        const order = list.map((x, i) => [i, score(x)]).filter(([, v]) => v < 1).sort((a, b) => a[1] - b[1]); k = order.length ? order[0][0] : 0; }
      current = 0; show(k); }
    else if (list.length) renderBar();
  };
  new MutationObserver(ms => { if (ms.every(m => m.target.closest?.('.b-labnow,.b-labnav') || [...m.addedNodes, ...m.removedNodes].every(n => n.classList?.contains('b-labnow') || n.classList?.contains('b-labnav')))) return; clearTimeout(sync.t); sync.t = setTimeout(sync, 30); }).observe(box, { childList: true, subtree: true });
  sync();
}


/* --- Ζωτικά and Παράδοση: they already show one step / one subsection at a time; add the same 'Τώρα' bar and a
   clear next button (step → next step → next subsection). --- */
function stepBar({ host, before, label, now, next, nextLabel, done }) {
  let bar = host.querySelector(':scope > .b-labnow.b-stepbar');
  if (!bar) { bar = el('div', 'b-labnow b-stepbar'); before ? before.before(bar) : host.prepend(bar); }
  bar.replaceChildren();
  const line = el('p', 'b-labnow-line'); line.append(el('span', 'b-labnow-k', label)); bar.append(line);
  const n = el('p', 'b-labnow-do'); n.append(el('b', '', 'Τώρα: '), document.createTextNode(now)); bar.append(n);
  let nav = host.querySelector(':scope > .b-labnav.b-stepnav');
  if (!nav) { nav = el('div', 'b-labnav b-stepnav'); host.append(nav); }
  nav.replaceChildren(el('span', ''));
  if (next) { const b = el('button', 'b-btn', nextLabel); b.type = 'button'; b.addEventListener('click', () => { next(); host.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); nav.append(b); }
  else nav.append(el('span', 'b-labnav-end', done || ''));
}
const VS_NOW = { practice: 'λύσε την άσκηση (π.χ. μέτρησε στη λωρίδα) και πάτα τον μπλε έλεγχο· το monitor δείχνει τα δεδομένα.', quiz: 'απάντησε στις ερωτήσεις και πάτα «Έλεγχος επιλογών».', handover: 'συμπλήρωσε την καταγραφή και την παράδοση και πάτα τον έλεγχο.' };
function watchVitals() {
  const ws = document.getElementById('vs-workspace'); if (!ws || ws.dataset.guided) return; ws.dataset.guided = '1';
  const sync = () => {
    const steps = [...document.querySelectorAll('[data-vs-step]')], cur = ws.dataset.step || 'practice', k = steps.findIndex(b => b.dataset.vsStep === cur);
    const topics = [...document.querySelectorAll('#vs-topic-nav button')], ti = topics.findIndex(b => b.getAttribute('aria-current') === 'true');
    const nextStep = steps[k + 1], nextTopic = topics[ti + 1];
    stepBar({ host: ws, before: ws.querySelector('.vs-step-nav')?.nextElementSibling, label: `Βήμα ${k + 1} από ${steps.length} · ${(topics[ti]?.textContent || '').trim()}${ti >= 0 ? ` (${ti + 1} από ${topics.length})` : ''}`,
      now: VS_NOW[cur] || 'λύσε την άσκηση.', next: nextStep ? () => nextStep.click() : nextTopic ? () => nextTopic.click() : null,
      nextLabel: nextStep ? 'Επόμενο βήμα ›' : 'Επόμενο ζωτικό σημείο ›', done: 'Ολοκλήρωσες το εργαστήριο.' });
  };
  new MutationObserver(sync).observe(ws, { attributes: true, attributeFilter: ['data-step', 'data-topic'] });
  sync();
}
function watchHandover() {
  const box = document.getElementById('hl-exercise'); if (!box || box.dataset.guided) return; box.dataset.guided = '1';
  const panel = box.closest('.vs-panel') || box.parentElement;
  const sync = () => {
    const topics = [...document.querySelectorAll('#hl-topic-nav button')], ti = topics.findIndex(b => b.getAttribute('aria-current') === 'true'), nt = topics[ti + 1];
    const goal = (document.getElementById('hl-goal')?.textContent || '').trim();
    stepBar({ host: panel, before: panel.querySelector('.vs-panel-heading')?.nextElementSibling, label: `Υποενότητα ${ti + 1} από ${topics.length}`,
      now: (goal ? goal.replace(/\.$/, '') + '. ' : '') + 'Συμπλήρωσε και πάτα τον μπλε έλεγχο.', next: nt ? () => nt.click() : null, nextLabel: 'Επόμενη υποενότητα ›', done: 'Ολοκλήρωσες το εργαστήριο.' });
  };
  new MutationObserver(ms => { if (ms.some(m => m.target.id === 'hl-index' || m.target.parentElement?.id === 'hl-index')) sync(); }).observe(document.getElementById('hl-index') || box, { childList: true, characterData: true, subtree: true });
  sync();
}
function watchOthers(tries = 0) { if (document.getElementById('vs-workspace')) watchVitals(); if (document.getElementById('hl-exercise')) watchHandover(); else if (tries < 40) setTimeout(() => watchOthers(tries + 1), 100); }
let want = '';
window.EkabLabGuide = Object.freeze({ show(id) { want = id; const k = exercises().findIndex(s => s.dataset.exercise === id); if (k >= 0) show(k); } });
const start = () => { intro(); watchSkills(); watchOthers(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
setTimeout(intro, 900); // after the shell marks the page title
