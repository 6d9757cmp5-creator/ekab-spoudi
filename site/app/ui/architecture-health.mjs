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

/* Κόμβοι που δεν ελέγχονται δημόσια (χρειάζονται λογαριασμό ή τρέχουν μόνο στη συσκευή). */
const UNTESTED = ['sync', 'learning'];

/* Μία κατάσταση ανά κόμβο του 3D: ok, error ή unknown, με σύντομο κείμενο.
   Κόμβος χωρίς δημόσιο έλεγχο δεν εμφανίζεται εδώ και δεν παίρνει ένδειξη. */
export function nodeHealth(report, gradingRows) {
  const nodes = {};
  for (const item of report?.results || []) {
    const n = nodes[item.node] ||= { total: 0, ok: 0, error: 0 };
    n.total++;
    if (item.state === 'ok') n.ok++;
    else if (item.state === 'error') n.error++;
  }
  const out = {};
  for (const [id, n] of Object.entries(nodes)) {
    out[id] = n.error ? { state: 'error', text: (n.total - n.ok) + ' από ' + n.total + ' σελίδες δεν ανοίγουν' }
      : n.ok === n.total ? { state: 'ok', text: n.total === 1 ? 'Η σελίδα ανοίγει' : 'Ανοίγουν και οι ' + n.total + ' σελίδες' }
      : { state: 'unknown', text: (n.total - n.ok) + ' από ' + n.total + ' σελίδες χωρίς επιβεβαίωση' };
  }
  if (gradingRows?.length) {
    const works = gradingRows.filter(row => row.state === 'Λειτουργεί').length;
    const failed = gradingRows.filter(row => row.state === 'Η δοκιμή απέτυχε');
    const known = gradingRows.some(row => row.state !== 'Δεν επιβεβαιώθηκε');
    out.grader = !known ? { state: 'unknown', text: 'Δεν υπάρχει πρόσφατη δοκιμή' }
      : failed.length ? { state: 'error', text: 'Λειτουργούν ' + works + ' από ' + gradingRows.length + ' ενότητες · δεν απαντούν: ' + failed.map(row => row.label).join(', ') }
      : works === gradingRows.length ? { state: 'ok', text: 'Λειτουργούν και οι ' + works + ' ενότητες' }
      : { state: 'unknown', text: 'Λειτουργούν ' + works + ' από ' + gradingRows.length + ' ενότητες · οι υπόλοιπες θέλουν επανέλεγχο' };
  }
  for (const id of UNTESTED) out[id] = { state: 'unknown', text: 'Δεν ελέγχεται δημόσια' };
  return out;
}

const SNAPSHOT_URL = 'https://raw.githubusercontent.com/6d9757cmp5-creator/ekab-spoudi/refs/heads/architecture-status/architecture-status.json';

const when = iso => new Date(iso).toLocaleString('el-GR', { day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit' });

/* Οι έλεγχοι του main (από το στιγμιότυπο) πάνω στους κόμβους των πυλών. */
const GATE_NODES = {
  siteChecks: ['site-checks', 'browser-tests', 'root-guard', 'registry-check'],
  hygiene: ['hygiene'],
  sourceScan: ['src-scan'],
};

export function gateHealth(snapshot) {
  const out = {};
  for (const [gate, nodes] of Object.entries(GATE_NODES)) {
    const run = snapshot?.gates?.[gate];
    if (!run?.at) continue;
    const state = run.conclusion === 'success' ? 'ok'
      : ['failure', 'timed_out', 'startup_failure'].includes(run.conclusion) ? 'error' : 'unknown';
    const text = (state === 'ok' ? 'Η τελευταία εκτέλεση πέρασε' : state === 'error' ? 'Η τελευταία εκτέλεση απέτυχε' : 'Η τελευταία εκτέλεση δεν ολοκληρώθηκε') +
      ' · ' + when(run.at);
    for (const id of nodes) out[id] = { state, text };
  }
  return out;
}

/* Η βαθμολόγηση έχει πρόβλημα και όταν η τελευταία εγκατάστασή της απέτυχε. */
export function gateGrader(snapshot, current) {
  const run = snapshot?.gates?.graderDeploy;
  if (!run?.at || !['failure', 'timed_out', 'startup_failure'].includes(run.conclusion)) return null;
  return { state: 'error', text: (current?.text ? current.text + ' · ' : '') + 'η τελευταία εγκατάσταση απέτυχε (' + when(run.at) + ')' };
}

/* Αριθμοί και καταστάσεις μετρημένοι από τον κώδικα, ανά κόμβο του 3D. */
export function liveFacts(snapshot) {
  const facts = snapshot?.facts;
  if (!facts?.counts) return null;
  const c = facts.counts;
  const n = value => Number.isFinite(value) && value > 0 ? value.toLocaleString('el-GR') : null;
  const nodes = {};
  const set = (id, metric, sub) => { if (metric) nodes[id] = { metric, ...(sub ? { sub } : {}) }; };
  set('appdirs', n(c.appGroups));
  set('tools', n(c.tools));
  set('services', n(c.services), n(c.registry) && 'μητρώο ' + n(c.registry) + ' εγγραφών');
  set('registry-check', n(c.registry));
  set('browser-tests', n(c.tests), 'σύνολα test · 4xx = 0');
  set('site-checks', n(c.pages), 'σελίδες · σύνδεσμοι · W3C');
  set('src-books', n(c.books));
  set('eoppep', n(c.eoppepQuestions));
  set('sos', n(c.eoppepQuestions));
  set('saek', n(c.saekChapters), n(c.saekCourses) && 'κεφάλαια · ' + n(c.saekCourses) + ' μαθήματα');
  if (Number.isInteger(c.approvedPassages)) {
    const waiting = Number.isInteger(c.pendingPassages) && c.pendingPassages > 0 ? ' · ' + c.pendingPassages.toLocaleString('el-GR') + ' σε έλεγχο' : '';
    nodes.retrieval = c.approvedPassages > 0
      ? { status: 'active', metric: c.approvedPassages.toLocaleString('el-GR'), sub: 'εγκεκριμένα, σε χρήση' + waiting }
      : { status: 'code', metric: '0', sub: 'εγκεκριμένα' + waiting };
  }
  if (typeof facts.scheduled?.sourceScan === 'boolean') {
    nodes['src-scan'] = facts.scheduled.sourceScan
      ? { status: 'active', metric: 'σάρωση', sub: 'προγραμματισμένη, αυτόματη' }
      : { status: 'code', metric: 'σάρωση', sub: 'δεν εκτελείται αυτόματα' };
  }
  return { checkedAt: snapshot.checkedAt, version: facts.version || '', commit: facts.commit || '', nodes };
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
        /* Το στιγμιότυπο του κώδικα διαβάζεται πάντα: μετρήσεις από τον κώδικα και
           αποτελέσματα ελέγχων στο main. Ανανεώνεται σε κάθε αλλαγή του main. */
        const response = await fetch(SNAPSHOT_URL + '?t=' + Date.now(), {
          ...options, signal: AbortSignal.timeout(8000),
        }).catch(() => null);
        const saved = response?.ok ? await response.json().catch(() => null) : null;
        if (saved) {
          snapshot = saved;
          const old = saved.grading;
          if (old?.checkedAt && (!grading || Date.parse(old.checkedAt) > Date.parse(grading.checkedAt))) grading = old;
        }
      } catch {
        // The last observation remains usable until it expires.
      }
    }
    const rows = describeGradingHealth(grading);
    gradingRows = rows;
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
  let gradingRows = null;
  let snapshot = null;
  let running = false;

  /* Στέλνει την κατάσταση κάθε κόμβου στο 3D. Κρατιέται και στο στοιχείο, ώστε το
     μοντέλο να τη βρει ακόμη κι αν φορτώσει μετά τον πρώτο έλεγχο. */
  function updateCard() {
    const host = document.querySelector('#arch3d');
    if (!host) return;
    host.archHealth = { ...nodeHealth(report, gradingRows), ...gateHealth(snapshot) };
    const grader = gateGrader(snapshot, host.archHealth.grader);
    if (grader) host.archHealth.grader = grader;
    host.archFacts = liveFacts(snapshot);
    host.dispatchEvent(new CustomEvent('architecture:facts', { detail: host.archFacts }));
    host.dispatchEvent(new CustomEvent('architecture:health', { detail: host.archHealth }));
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
        new Date(report.checkedAt).toLocaleTimeString('el-GR') + coverage + (issues.length
          ? ' · ' + issues.length + ' θέλουν έλεγχο: ' + issues.slice(0, 8).map(item => item.label).join(', ') + (issues.length > 8 ? '…' : '')
          : '');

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

