import { SAEK_COURSES } from './services/study-plan/plan.mjs';
const HUBS_BASE=new URL('../',import.meta.url);

const mode = document.body.dataset.learningMode;
const params = new URLSearchParams(location.search);
const type = ['saek', 'eoppep', 'seminars'].includes(params.get('type')) ? params.get('type') : 'saek';
const content = document.getElementById('learning-content');
const study = mode === 'study';
const other = study ? 'practice' : 'study';
if (!study && type !== 'seminars') {
  location.replace(new URL(type === 'saek' ? './saek-exams.html' : './theory.html?mode=exam&section=practice' + (params.get('bank') === 'all' ? '&bank=all' : ''),location.href));
}
const node = (tag, text, cls) => {
  const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n;
};
const link = (text, href) => { const n = node('a', text, 'btn secondary'); n.href = href; return n; };
// Εισαγωγικό βίντεο μαθήματος: παίζει σε παράθυρο εδώ, χωρίς να ανοίγει κεφάλαιο.
let seriesReady = null;
function loadSeries() {
  if (window.EKAB_COURSE_VIDEO_SERIES) return Promise.resolve();
  return seriesReady ||= new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = new URL('app/exams/saek-videos.js',HUBS_BASE).href; s.onload = resolve; s.onerror = reject; document.head.append(s); });
}
function introDialog() {
  let d = document.getElementById('course-intro-dialog');
  if (d) return d;
  d = document.createElement('dialog'); d.id = 'course-intro-dialog'; d.className = 'course-intro-dialog'; d.setAttribute('aria-labelledby', 'course-intro-dialog-title');
  const close = node('button', 'Κλείσιμο ✕', 'btn secondary'); close.type = 'button';
  const title = node('h2', '', ''); title.id = 'course-intro-dialog-title';
  const video = document.createElement('video'); video.controls = true; video.preload = 'metadata'; video.playsInline = true;
  const stop = () => { video.pause(); video.removeAttribute('src'); video.load(); };
  close.addEventListener('click', () => d.close()); d.addEventListener('close', stop); d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.append(close, title, video); document.body.append(d); return d;
}
function introButton(course) {
  const b = node('button', '▶ Εισαγωγή', 'btn secondary'); b.type = 'button';
  b.setAttribute('aria-label', 'Εισαγωγικό βίντεο: ' + course.title);
  b.addEventListener('click', async () => {
    try { await loadSeries(); } catch { return; }
    const part = (window.EKAB_COURSE_VIDEO_SERIES?.[course.id]?.parts || []).find(p => Number(p.chapter) === 0);
    if (!part) return;
    const d = introDialog(); d.querySelector('h2').textContent = 'Εισαγωγή: ' + course.title;
    const v = d.querySelector('video'); v.src = part.url; v.setAttribute('aria-label', 'Εισαγωγικό βίντεο: ' + course.title);
    d.showModal();
  });
  return b;
}
document.querySelector(`[data-learning-type="${type}"]`).setAttribute('aria-current', 'page');
content.replaceChildren();
const cross = document.getElementById('learning-crosslink');
function crossLink(courses = '') {
  const destination = study && type !== 'seminars' ?
    (type === 'saek' ? 'pages/practice/saek-exams.html' : 'pages/study/theory.html?mode=exam&section=practice') :
    other + '.html?type=' + type + (courses ? '&courses=' + encodeURIComponent(courses) : '');
  cross.replaceChildren(link(study ? 'Πήγαινε στην εξάσκηση αυτής της ενότητας' : 'Πήγαινε στη μελέτη αυτής της ενότητας',
    destination));
}
crossLink();

if (type === 'saek') {
  content.append(node('h2', study ? 'Μαθήματα ΣΑΕΚ' : 'Εξάσκηση ΣΑΕΚ'));
  if (!study) {
    content.append(node('p', 'Διάλεξε εξάμηνο, μάθημα, αριθμό ερωτήσεων και δυσκολία στην επόμενη σελίδα.'),
      link('Άνοιγμα εξετάσεων ΣΑΕΚ', 'pages/practice/saek-exams.html'));
  } else {
    const label = node('label', 'Εξάμηνο'); label.htmlFor = 'hub-semester';
    const select = node('select'); select.id = 'hub-semester';
    for (const value of ['all', 'Α', 'Β', 'Γ', 'Δ']) {
      const option = node('option', value === 'all' ? 'Όλα τα εξάμηνα' : value + '΄ εξάμηνο'); option.value = value; select.append(option);
    }
    const list = node('div', null, 'learning-courses');
    function courses() {
      list.replaceChildren();
      for (const course of SAEK_COURSES.filter(c => select.value === 'all' || c.semester === select.value)) {
        const card = node('article', null, 'learning-course');
        card.append(node('h3', course.title), node('p', course.semester + '΄ εξάμηνο · ' + course.chapters + ' κεφάλαια'),
          link('Μελέτη μαθήματος', 'saek-course-' + course.id + '.html#lesson-1'), introButton(course));
        list.append(card);
      }
    }
    select.addEventListener('change', courses); content.append(label, select, list); courses();
  }
} else if (type === 'eoppep') {
  content.append(node('h2', '314 επίσημες ερωτήσεις ΕΟΠΠΕΠ'), node('p', '105 γενικές και 209 ειδικές ερωτήσεις.'));
  if (study) {
    content.append(link('Άνοιγμα καταλόγου και απαντήσεων', 'pages/study/theory.html?view=catalog&section=study'));
  } else {
    const label = node('label', 'Ερωτήσεις εξάσκησης'); label.htmlFor = 'eoppep-bank';
    const bank = node('select'); bank.id = 'eoppep-bank';
    for (const [value, title] of [['official', 'Μόνο οι 314 επίσημες'], ['all', 'Όλες: 314 επίσημες + 121 συμπληρωματικές (435)']]) {
      const option = node('option', title); option.value = value; bank.append(option);
    }
    const start = link('Έναρξη εξάσκησης', 'pages/study/theory.html?mode=exam&section=practice'); start.id = 'eoppep-start';
    bank.addEventListener('change', () => { start.href = 'pages/study/theory.html?mode=exam&section=practice' + (bank.value === 'all' ? '&bank=all' : ''); });
    content.append(label, bank, node('p', 'Οι συμπληρωματικές ασκήσεις επισημαίνονται ξεχωριστά και δεν προσμετρώνται στην επίσημη πρόοδο.'), start,
      link('Πρακτικό μέρος ΕΟΠΠΕΠ', 'pages/practice/practical_exam.html'), link('Θέματα ανάπτυξης', 'pages/practice/written_exam.html'),
      link('Πρόσθετες ασκήσεις', 'pages/practice/supplementary_practice.html'), link('Εξεταστική προετοιμασία', 'pages/practice/exam_focus.html'));
  }
} else {
  content.append(node('h2', 'Ποια σεμινάρια θέλεις;'), node('p', 'Επίλεξε ένα ή περισσότερα.'));
  const names = [['bls', 'BLS / AED'], ['pbls', 'PBLS'], ['ils', 'ILS'], ['phtls', 'PHTLS'], ['als', 'ALS']];
  const selected = new Set((params.get('courses') || '').split(',').filter(id => names.some(n => n[0] === id)));
  const choices = node('div'); const list = node('div', null, 'learning-courses');
  function seminars() {
    const ids = [...selected].join(',');
    const url = new URL(location.href); if (ids) url.searchParams.set('courses', ids); else url.searchParams.delete('courses');
    history.replaceState(null, '', url); crossLink(ids); list.replaceChildren();
    if (!selected.size) list.append(node('p', 'Επίλεξε τουλάχιστον ένα σεμινάριο από τη λίστα.'));
    for (const [id, name] of names.filter(([id]) => selected.has(id))) {
      const card = node('article', null, 'learning-course');
      card.append(node('h3', name), link(study ? 'Μελέτη ' + name : 'Τεστ και διαγωνίσματα ' + name,
        'pages/practice/seminar-prep.html?section=' + mode + '#' + id)); list.append(card);
    }
  }
  for (const [id, name] of names) {
    const label = node('label', null, 'learning-seminar-choice'); const check = node('input');
    check.type = 'checkbox'; check.value = id; check.checked = selected.has(id);
    check.addEventListener('change', () => { check.checked ? selected.add(id) : selected.delete(id); seminars(); });
    label.append(check, document.createTextNode(name)); choices.append(label);
  }
  content.append(choices, list); seminars();
}
