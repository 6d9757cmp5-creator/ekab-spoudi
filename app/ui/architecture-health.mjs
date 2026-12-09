const checks = [
  ['core', 'Αρχική', 'index.html'],
  ['saek', 'Μελέτη ΣΑΕΚ', 'saek.html'],
  ['saek', 'Κεφάλαιο ΣΑΕΚ', 'saek-course-01.html'],
  ['eoppep', 'Ερωτήσεις ΕΟΠΠΕΠ', 'eoppep.html'],
  ['eoppep', 'Προσομοίωση εξέτασης', 'exam-sim.html'],
  ['seminars', 'Σεμινάρια', 'seminar-prep.html'],
  ['pharma', 'Φαρμακολογία', 'farmaka.html'],
  ['media3d', '3D ανατομία', 'tools/anatomy-3d/index.html'],
  ['tools', 'Εργαλεία', 'tools.html'],
  ['local', 'Σελίδα προόδου', 'progress-v6.html'],
  ['pages', 'Αρχιτεκτονική', 'arxitektoniki.html'],
  ['sw', 'Αρχείο service worker', 'sw.js', 'script'],
];


function networkURL(url) {
  const probe = new URL(url);
  probe.searchParams.set('_architecture_check', crypto.randomUUID());
  return probe;
}

export function discoveredRoutes(base, routes) {
  if (!Array.isArray(routes) || !routes.length) throw new Error('Empty or invalid public routes');
  const root = new URL('.', base);
  const known = new Set(checks.map(([, , path]) => new URL(path, root).href));
  const discovered = [];
  for (const path of routes) {
    if (typeof path !== 'string' || path.startsWith('//') || path.includes('\\')) continue;
    const url = new URL(path.replace(/^\//, ''), root);
    if (!url.href.startsWith(root.href) || url.search || url.hash ||
        !/(?:\.html|\/)$/i.test(url.pathname) ||
        /(?:^|\/)(?:404|oauth-callback|agents|claude|security)\.html$/i.test(url.pathname) || known.has(url.href)) continue;
    if (url.pathname === root.pathname) continue;
    known.add(url.href);
    const relative = url.pathname.slice(root.pathname.length);
    const node = /^saek-course-/.test(relative) ? 'saek' : 'core';
    discovered.push([node, relative, relative]);
  }
  return discovered;
}

export async function checkArchitecture(base, { request = fetch, timeout = 8000 } = {}) {
  const started = Date.now();
  const catalog = new URL('architecture-routes.json', base);
  const query = networkURL(catalog);
  let routes = [];
  let inventory = { state: 'unverified', url: catalog.href };
  try {
    const response = await request(query, {
      cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(timeout),
    });
    if (response.ok && response.url === query.href) {
      routes = discoveredRoutes(base, (await response.json()).routes);
      inventory = { ...inventory, state: 'ok', discovered: routes.length };
    } else {
      await response.body?.cancel().catch(() => {});
    }
  } catch {
    // The core probes still run if the route catalog cannot be verified.
  }

  const queue = [...checks, ...routes];
  const results = new Array(queue.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(8, queue.length) }, async () => {
    while (next < queue.length) {
      const index = next++;
      results[index] = await probeRoute(queue[index]);
    }
  }));

  async function probeRoute([node, label, path, type]) {
    const url = new URL(path, base);
    const probe = networkURL(url);
    const start = Date.now();
    const result = { node, label, url: url.href };
    try {
      const response = await request(probe, {
        cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(timeout),
      });
      const expected = type === 'script' ? /javascript|ecmascript/i : /text\/html/i;
      const status = response.status;
      // The service worker can return a cached document during a network failure.
      // Its response URL lacks this request's unique query value.
      const arrived = new URL(response.url || url);
      const verified = arrived.href.startsWith(new URL('.', base).href) &&
        arrived.searchParams.get('_architecture_check') === probe.searchParams.get('_architecture_check');
      const state = !verified ? 'unverified'
        : response.ok && expected.test(response.headers.get('content-type') || '') ? 'ok' : 'error';
      await response.body?.cancel().catch(() => {});
      return { ...result, state, status, elapsedMs: Date.now() - start };
    } catch (error) {
      return { ...result, state: 'unverified',
        reason: error.name === 'TimeoutError' ? 'timeout' : 'network',
        elapsedMs: Date.now() - start };
    }

  }

  return {
    schemaVersion: 2, base: new URL('.', base).href, checkedAt: new Date().toISOString(),
    elapsedMs: Date.now() - started, scope: 'public-http', inventory, results,
    untested: ['sync', 'learning'],
  };
}

const labels = {
  ok: 'Διαθέσιμο',
  error: 'Σφάλμα',
  unverified: 'Ανεπιβεβαίωτο',
};

export function describeCheck(result) {
  return [labels[result.state], result.status && 'HTTP ' + result.status,
    result.reason === 'timeout' && 'λήξη χρονικού ορίου'].filter(Boolean).join(' · ');
}


const gradingLabels = {
  saek: 'ΣΑΕΚ',
  eoppep: 'ΕΟΠΠΕΠ · θεωρία',
  eoppep_practical: 'ΕΟΠΠΕΠ · πρακτική',
  seminar: 'Σεμινάρια · γραπτές ασκήσεις',
  seminar_case: 'Σεμινάρια · σενάρια',
  old_written: 'ΕΟΠΠΕΠ · παλαιού τύπου',
  mentor_oral: 'Μέντορας · γραπτή εξάσκηση',
};

export function describeGradingHealth(report, now = Date.now()) {
  const observed = Date.parse(report?.checkedAt);
  const recent = Number.isFinite(observed) && observed <= now && now - observed <= 8 * 60 * 60 * 1000;
  return Object.entries(gradingLabels).map(([id, label]) => {
    const state = recent ? report.sections?.[id] : undefined;
    return { label, state: state === 'available' ? 'Λειτουργεί'
      : state === 'unavailable' ? 'Η δοκιμή απέτυχε' : state === 'inconclusive' ? 'Χρειάζεται επανέλεγχο' : 'Δεν επιβεβαιώθηκε' };
  });
}

export function mountArchitectureHealth(section) {
  const dialog = section.querySelector('dialog');
  const status = dialog.querySelector('[role="status"]');
  const refresh = section.querySelector('button');
  const gradingSummary = dialog.querySelector('[data-grading-summary]');
  const gradingList = dialog.querySelector('[data-grading]');
  let grading = null;
  let gradingChecked = -Infinity;

  async function loadGrading() {
    if (Date.now() - gradingChecked > 60000) {
      gradingChecked = Date.now();
      try {
        const options = { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(8000) };
        const live = location.origin === 'https://6d9757cmp5-creator.github.io'
          ? await fetch('https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/grading-health', options).catch(() => null)
          : null;
        const latest = live?.ok ? await live.json().catch(() => null) : null;
        if (latest?.checkedAt) grading = latest;
        else {
          const snapshot = await fetch('https://raw.githubusercontent.com/6d9757cmp5-creator/ekab-spoudi/refs/heads/architecture-status/architecture-status.json', {
            ...options, signal: AbortSignal.timeout(8000),
          });
          const saved = snapshot.ok ? (await snapshot.json()).grading : null;
          if (saved?.checkedAt && (!grading || Date.parse(saved.checkedAt) > Date.parse(grading.checkedAt))) grading = saved;
        }
      } catch {
        // The last observation remains usable until it expires.
      }
    }
    const rows = describeGradingHealth(grading);
    const count = rows.filter(row => row.state === 'Λειτουργεί').length;
    gradingSummary.textContent = rows.every(row => row.state === 'Δεν επιβεβαιώθηκε')
      ? 'Δεν υπάρχει πρόσφατη συνθετική δοκιμή.'
      : count + '/' + rows.length + ' ενότητες πέρασαν τη δοκιμή · ' +
        new Date(grading.checkedAt).toLocaleString('el-GR');
    gradingList.replaceChildren(...rows.map(row => {
      const li = document.createElement('li');
      li.textContent = row.label + ' — ' + row.state;
      return li;
    }));
    updateCard();
  }
  let report;
  let running = false;

  function updateCard() {
    const badge = document.querySelector('#arch3d [data-health-node]');
    if (!badge) return;
    if (badge.dataset.healthNode === 'grader') {
      badge.textContent = gradingSummary.textContent;
      return;
    }
    const matches = report?.results.filter(item => item.node === badge.dataset.healthNode);
    const ready = matches?.filter(item => item.state === 'ok').length;
    badge.textContent = matches?.length
      ? 'Δημόσιες διαδρομές: ' + ready + '/' + matches.length + ' διαθέσιμες.'
      : 'Δημόσιος έλεγχος: δεν υπάρχει αποτέλεσμα για αυτόν τον κόμβο.';
  }


  async function run() {
    if (running) return;
    running = true;
    status.textContent = 'Έλεγχος δημόσιων διαδρομών…';
    try {
      report = await checkArchitecture(new URL('.', location.href));
      const ok = report.results.filter(item => item.state === 'ok');
      const issues = report.results.filter(item => item.state !== 'ok');
      const coverage = report.inventory.state === 'ok'
        ? ' · ' + report.inventory.discovered + ' από αυτόματη ανακάλυψη'
        : ' · Ο κατάλογος διαδρομών δεν επιβεβαιώθηκε';
      status.textContent = ok.length + '/' + report.results.length + ' διαθέσιμες · ' +
        new Date(report.checkedAt).toLocaleTimeString('el-GR') + coverage + (issues.length ? ' · ' + issues.length + ' θέλουν έλεγχο' : '');

      updateCard();
    } finally {
      running = false;
    }
  }

  document.querySelector('#arch3d')?.addEventListener('architecture:selection', updateCard);
  refresh.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
    loadGrading();
    run();
  });
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (!report || Date.now() - Date.parse(report.checkedAt) > 60000)) run();
  });
  setInterval(() => { if (!document.hidden) { loadGrading(); run(); } }, 60000);
  loadGrading();
  run();
}

