/* Keep reading and practice separate while reusing the existing tools. */
(() => {
  function init() {
    const file = location.pathname.split('/').pop();
    const params = new URLSearchParams(location.search);
    const saek = /^saek-course-\d{2}\.html$/.test(file) || ['saek.html', 'saek-exams.html'].includes(file);
    const seminar = file === 'seminar-prep.html';
    const eoppep = ['eoppep.html', 'theory.html', 'practical_exam.html', 'supplementary_practice.html'].includes(file);
    if (!saek && !seminar && !eoppep) return;
    const type = saek ? 'saek' : seminar ? 'seminars' : 'eoppep';
    const practice = params.get('section') === 'practice' || params.get('mode') === 'exam' ||
      ['saek-exams.html', 'practical_exam.html', 'supplementary_practice.html'].includes(file);
    document.body.dataset.learningSection = practice ? 'practice' : 'study';
    const main = document.querySelector('main, .main'); if (!main) return;
    const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = 'styles/learning-hubs.css?v=20261118-1'; document.head.append(style);
    const nav = document.createElement('nav'); nav.className = 'learning-context'; nav.setAttribute('aria-label', 'Μελέτη και εξάσκηση');
    const title = document.createElement('strong'); title.textContent = (practice ? 'Εξάσκηση' : 'Μελέτη') + ' · ' + (saek ? 'ΣΑΕΚ' : seminar ? 'Σεμινάρια' : 'ΕΟΠΠΕΠ');
    nav.append(title);
    for (const [mode, label] of [['study', 'Μελέτη'], ['practice', 'Εξάσκηση']]) {
      if ((mode === 'practice') === practice) continue;
      const a = document.createElement('a'); a.textContent = label;
      a.href = seminar && /^#(bls|pbls|ils|phtls|als)$/.test(location.hash) ? 'seminar-prep.html?section=' + mode + location.hash :
        mode === 'practice' ? type === 'saek' ? 'saek-exams.html' : type === 'eoppep' ? 'theory.html?mode=exam&section=practice' : 'practice.html?type=seminars' : 'study.html?type=' + type;
      const course = /^saek-course-(\d{2})\.html$/.exec(file)?.[1] || params.get('course');
      if (saek && /^(0[1-9]|1\d|20)$/.test(course || '')) {
        a.href = mode === 'study' ? 'saek-course-' + course + '.html' : 'saek-exams.html?course=' + course;
      }
      nav.append(a);
    }
    main.prepend(nav);
    if (practice) {
      const types = document.createElement('nav'); types.className = 'learning-tabs'; types.setAttribute('aria-label', 'Επιλογή εξάσκησης');
      for (const [id, label, href] of [['saek', 'ΣΑΕΚ ΕΚΑΒ', 'saek-exams.html'], ['eoppep', 'ΕΟΠΠΕΠ', 'theory.html?mode=exam&section=practice'], ['seminars', 'Σεμινάρια', 'practice.html?type=seminars']]) {
        const current = id === type;
        const item = document.createElement(current ? 'span' : 'a'); item.textContent = label;
        if (current) item.setAttribute('aria-current', 'page'); else item.href = href;
        types.append(item);
      }
      nav.after(types);
    }
    if (file === 'theory.html' && practice) {
      const title = document.querySelector('#setup h2'); if (title) title.textContent = 'Ρυθμίσεις εξάσκησης ΕΟΠΠΕΠ';
      const begin = document.getElementById('begin'); if (begin) begin.textContent = 'Έναρξη εξάσκησης';
      const back = document.getElementById('goHome'); if (back) back.textContent = 'Επιστροφή στις ρυθμίσεις εξάσκησης';
      const bank = document.getElementById('practiceBank');
      document.getElementById('practiceBankField').hidden = false;
      bank.value = params.get('bank') === 'all' ? 'all' : 'official';
      bank.addEventListener('change', () => {
        const url = new URL(location.href);
        if (bank.value === 'all') url.searchParams.set('bank', 'all'); else url.searchParams.delete('bank');
        location.assign(url.href);
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();
