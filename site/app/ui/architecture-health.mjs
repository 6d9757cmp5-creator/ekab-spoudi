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
        /(?:^|\/)404\.html$/i.test(url.pathname) || known.has(url.href)) continue;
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
  const dialog = section.querySelector('dialog');
  const status = dialog.querySelector('[role="status"]');
  const problems = dialog.querySelector('[data-problems]');
  const available = dialog.querySelector('[data-available]');
  const refresh = section.querySelector('button');
  let report;
  let running = false;

  function updateCard() {
    const badge = document.querySelector('#arch3d [data-health-node]');
    if (!badge) return;
    const matches = report?.results.filter(item => item.node === badge.dataset.healthNode);
    const ready = matches?.filter(item => item.state === 'ok').length;
    badge.textContent = matches?.length
      ? 'Δημόσιες διαδρομές: ' + ready + '/' + matches.length + ' διαθέσιμες.'
      : 'Δημόσιος έλεγχος: δεν υπάρχει αποτέλεσμα για αυτόν τον κόμβο.';
  }

  function renderRows(items) {
    return items.map(item => {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.href = item.url;
      link.textContent = item.label;
      row.append(link, ' — ' + describeCheck(item));
      return row;
    });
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
        new Date(report.checkedAt).toLocaleTimeString('el-GR') + coverage;
      problems.replaceChildren(...renderRows(issues));
      available.replaceChildren(...renderRows(ok));
      updateCard();
    } finally {
      running = false;
    }
  }

  document.querySelector('#arch3d')?.addEventListener('architecture:selection', updateCard);
  refresh.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
    run();
  });
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (!report || Date.now() - Date.parse(report.checkedAt) > 60000)) run();
  });
  setInterval(() => { if (!document.hidden) run(); }, 60000);
  run();
}
