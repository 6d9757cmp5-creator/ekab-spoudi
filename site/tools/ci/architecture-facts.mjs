/* Στοιχεία της αρχιτεκτονικής, μετρημένα από τον ίδιο τον κώδικα.

   Τρέχει στο workflow «Architecture health» σε κάθε αλλαγή του main και κάθε 15 λεπτά.
   Το αποτέλεσμα μπαίνει στο δημόσιο στιγμιότυπο που διαβάζει η σελίδα Αρχιτεκτονική κάθε
   λεπτό, ώστε το 3D να δείχνει πάντα τον τρέχοντα κώδικα και όχι αριθμούς γραμμένους με
   το χέρι. Γράφει μόνο αριθμούς και καταστάσεις: κανένα όνομα αρχείου, καμία διαδρομή,
   κανένα προσωπικό στοιχείο.
*/
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['node_modules', 'vendor', 'third_party']);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out); else out.push(path);
  }
  return out;
}

const folders = dir => existsSync(dir)
  ? readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory() && !entry.name.startsWith('.')).length
  : 0;
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const length = value => Array.isArray(value) ? value.length : Object.keys(value || {}).length;

/* Book excerpts for grading: approved ones are in use, pending ones await human review. */
function passageCounts(path) {
  const records = existsSync(path) ? json(path).records : [];
  const list = Array.isArray(records) ? records : [];
  return {
    approvedPassages: list.filter(record => record.decision === 'approved-for-grading').length,
    pendingPassages: list.filter(record => record.decision === 'pending').length,
  };
}

/* root: η ρίζα του αποθετηρίου. */
export function collectFacts(root = '.') {
  const site = join(root, 'site');
  const files = walk(site);
  const named = suffix => files.find(path => path.replace(/\\/g, '/').endsWith(suffix));

  const registry = json(join(site, 'services/registry.json'));
  const courses = files.filter(path => /[\\/]saek-course-\d+\.html$/.test(path));
  const chapters = courses.reduce((sum, path) =>
    sum + new Set(readFileSync(path, 'utf8').match(/id="lesson-\d+"/g) || []).size, 0);
  const books = named('knowledge-base/full-books/archive-manifest.json');
  const questions = named('/official_questions.json');

  const workflows = join(root, '.github/workflows');
  const flows = existsSync(workflows)
    ? readdirSync(workflows).filter(name => /\.ya?ml$/.test(name)).map(name => readFileSync(join(workflows, name), 'utf8'))
    : [];
  const scheduled = pattern => flows.some(text => /^\s*schedule:/m.test(text) && pattern.test(text));

  return {
    counts: {
      appGroups: folders(join(site, 'app')),
      tools: folders(join(site, 'tools')),
      services: folders(join(site, 'services')),
      registry: length(registry.entries),
      tests: files.filter(path => /\.test\.m?js$/.test(path)).length,
      pages: files.filter(path => path.replace(/\\/g, '/').includes('/pages/') && path.endsWith('.html')).length,
      books: books ? length(json(books).books) : 0,
      eoppepQuestions: questions ? length(json(questions)) : 0,
      saekCourses: courses.length,
      saekChapters: chapters,
      ...passageCounts(join(site, 'functions/answer-grader/book-passage-reviews.json')),
    },
    scheduled: {
      sourceScan: scheduled(/knowledge-refresh\/scan\.mjs/),
    },
    version: existsSync(join(site, 'version.json')) ? String(json(join(site, 'version.json')).version || '') : '',
  };
}

/* Το τελευταίο ολοκληρωμένο αποτέλεσμα κάθε ελέγχου στο main, από το GitHub. */
export const GATES = {
  siteChecks: 'site-checks.yml',
  hygiene: 'repository-hygiene.yml',
  graderDeploy: 'deploy-answer-grader.yml',
  sourceScan: 'review-candidate-sources.yml',
};

export async function latestRuns(repository, token, request = fetch) {
  const gates = {};
  for (const [id, file] of Object.entries(GATES)) {
    try {
      const response = await request(
        `https://api.github.com/repos/${repository}/actions/workflows/${file}/runs?branch=main&status=completed&per_page=1`,
        { headers: { accept: 'application/vnd.github+json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
          signal: AbortSignal.timeout(10000) });
      const run = response.ok ? (await response.json()).workflow_runs?.[0] : null;
      if (run && Number.isFinite(Date.parse(run.updated_at))) {
        gates[id] = { conclusion: String(run.conclusion || 'unknown'), at: new Date(run.updated_at).toISOString() };
      }
    } catch { /* Χωρίς αποτέλεσμα, ο κόμβος μένει «χωρίς επιβεβαίωση». */ }
  }
  return gates;
}
