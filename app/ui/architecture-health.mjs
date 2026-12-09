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

export async function checkArchitecture(base, { request = fetch, timeout = 8000 } = {}) {
  const started = Date.now();
  const results = await Promise.all(checks.map(async ([node, label, path, type]) => {
    const url = new URL(path, base);
    const probe = new URL(url);
    probe.searchParams.set('_architecture_check', crypto.randomUUID());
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
      const state = response.url !== probe.href ? 'unverified'
        : response.ok && expected.test(response.headers.get('content-type') || '') ? 'ok' : 'error';
      await response.body?.cancel().catch(() => {});
      return { ...result, state, status, elapsedMs: Date.now() - start };
    } catch (error) {
      return { ...result, state: 'unverified',
        reason: error.name === 'TimeoutError' ? 'timeout' : 'network',
        elapsedMs: Date.now() - start };
    }
  }));
  return {
    schemaVersion: 1, base: new URL('.', base).href, checkedAt: new Date().toISOString(),
    elapsedMs: Date.now() - started, scope: 'public-http', results,
    untested: ['account', 'sync', 'grader', 'learning'],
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

export function mountArchitectureHealth(section) {
  const status = section.querySelector('[role="status"]');
  const list = section.querySelector('ul');
  const refresh = section.querySelector('button');
  const download = section.querySelector('a[download]');
  let report;

  function updateCard() {
    const badge = document.querySelector('#arch3d [data-health-node]');
    if (!badge) return;
    const matches = report?.results.filter(item => item.node === badge.dataset.healthNode);
    badge.textContent = matches?.length
      ? matches.map(item => item.label + ' — ' + describeCheck(item)).join(' / ')
      : 'Δημόσιος έλεγχος: δεν υπάρχει αποτέλεσμα για αυτόν τον κόμβο.';
  }

  async function run() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    status.textContent = 'Έλεγχος δημόσιων διαδρομών…';
    try {
      report = await checkArchitecture(new URL('.', location.href));
      list.replaceChildren(...report.results.map(item => {
        const row = document.createElement('li');
        const link = document.createElement('a');
        link.href = item.url;
        link.textContent = item.label;
        row.append(link, ' — ' + describeCheck(item));
        return row;
      }));
      const available = report.results.filter(item => item.state === 'ok').length;
      status.textContent = available + '/' + report.results.length + ' διαθέσιμες · ' +
        new Date(report.checkedAt).toLocaleTimeString('el-GR');
      const oldUrl = download.getAttribute('href');
      if (oldUrl?.startsWith('blob:')) URL.revokeObjectURL(oldUrl);
      download.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {
        type: 'application/json',
      }));
      download.hidden = false;
      updateCard();
    } finally {
      refresh.disabled = false;
    }
  }

  document.querySelector('#arch3d')?.addEventListener('architecture:selection', updateCard);
  refresh.addEventListener('click', run);
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - Date.parse(report?.checkedAt ?? 0) > 60000) run();
  });
  setInterval(() => { if (!document.hidden) run(); }, 60000);
  run();
}
