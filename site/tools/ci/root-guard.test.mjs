import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkCheckout, inspectLayout } from './root-guard.mjs';

const policy = {
  rootFiles: { 'README.md': 'Repository landing documentation' },
  rootGroups: { site: 'Application source tree', '.github': 'Repository governance configuration' },
  siteFiles: { 'sw.js': 'Public service worker scope' },
  siteGroups: { pages: 'Page sources by learner section', app: 'Client source organized by feature' },
};
const baseline = ['README.md', '.github/CONTRIBUTING.md', 'site/sw.js', 'site/pages/source/home/index.html', 'site/app/notes/old_panel.js'];

function check(currentPaths, nextPolicy = policy, previousPolicy = policy) {
  return inspectLayout({ currentPaths, previousPaths: baseline, policy: nextPolicy, previousPolicy });
}

test('existing names and new feature-owned paths pass', () => {
  assert.deepEqual(check([...baseline, 'site/app/notes/panel.test.mjs']), []);
});

test('rejects new public root, hidden repo root file, and unknown groups', () => {
  const issues = check([...baseline, 'site/new-page.html', '.env.example', 'not-a-group/a.txt', 'site/unassigned/search.json']);
  for (const location of ['site/new-page.html', '.env.example', 'not-a-group/a.txt', 'site/unassigned/search.json']) {
    assert.ok(issues.some((issue) => issue.includes(location) && issue.includes('outside the approved layout')));
  }
  assert.ok(issues.some((issue) => issue.includes('site/pages/source/<section>/')));
});

test('rejects temporary and version labels in new filenames or directories and catch-all folders', () => {
  const issues = check([...baseline, 'site/app/Study.BETA.jsx', 'site/app/v6/theme.js', 'site/app/notes/ARCHIVE-final.md', 'site/app/notes/new_file.js', 'site/app/notes/report-copy.md', 'site/app/common/theme.js']);
  assert.equal(issues.filter((issue) => issue.includes('persistent descriptive name')).length, 5);
  assert.equal(issues.filter((issue) => issue.includes('catch-all folder')).length, 1);
});

test('fails allowlist growth even when a newly added path is listed with a reason', () => {
  const expanded = { ...policy, siteFiles: { ...policy.siteFiles, 'browser.html': 'Justification alone does not permit growth' } };
  const issues = check([...baseline, 'site/browser.html'], expanded);
  assert.ok(issues.some((issue) => issue.includes('do not enlarge the allowlist')));
});

test('requires a vacated allowlist entry to be removed', () => {
  const cleaned = baseline.filter((path) => path !== 'site/sw.js');
  assert.match(check(cleaned)[0], /remove this unused entry/);
  assert.deepEqual(check(cleaned, { ...policy, siteFiles: {} }), []);
});

test('two directories with the same leaf name are checked by full path', () => {
  const problems = check([...baseline, 'site/app/study/old_panel.js']);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /site\/app\/study\/old_panel\.js/);
});

test('checks staged and untracked paths, and also the policy from the actual base commit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'layout-guard-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' });
  const put = (path, content = '') => {
    const file = join(dir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  const policyFile = 'site/tools/ci/layout-policy.json';
  const basePolicy = { ...policy, siteGroups: { ...policy.siteGroups, tools: 'Layout policy and verification tools' } };
  try {
    git('init', '-q');
    for (const path of baseline) put(path);
    put(policyFile, JSON.stringify(basePolicy));
    git('add', '.');
    git('-c', 'user.name=Layout Tests', '-c', 'user.email=layout@example.invalid', 'commit', '-qm', 'Baseline');
    assert.deepEqual(checkCheckout({ cwd: dir }), []);
    put('site/app/notes/panel-copy.js');
    assert.match(checkCheckout({ cwd: dir })[0], /panel-copy/);
    git('add', 'site/app/notes/panel-copy.js');
    assert.match(checkCheckout({ cwd: dir })[0], /panel-copy/);
    rmSync(join(dir, 'site/app/notes/panel-copy.js'));
    assert.deepEqual(checkCheckout({ cwd: dir }), []);
    put('site/unreviewed.json');
    put(policyFile, JSON.stringify({ ...basePolicy, siteFiles: { ...basePolicy.siteFiles, 'unreviewed.json': 'Unapproved root growth tested here' } }));
    assert.match(checkCheckout({ cwd: dir })[0], /do not enlarge/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
