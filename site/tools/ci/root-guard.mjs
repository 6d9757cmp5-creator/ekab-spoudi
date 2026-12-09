/* Check the source checkout, not the generated public URL tree. */
import { execFileSync } from 'node:child_process';
import { trustedExecutable } from './trusted-executables.mjs';
import { readFileSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const policyPath = 'site/tools/ci/layout-policy.json';
// The only reviewed baseline that predates the policy; missing policy is otherwise a hard error.
const initialBase = '4b0b7f3070b21e8131b0b57da778b7eb222892f3';
const temporaryName = /(?:^|[-_.\s])(?:v\d+|beta|legacy|old|new|final|temp|tmp|copy)(?=$|[-_.\s])/i;
const genericGroup = /^(?:misc|miscellaneous|stuff|other|common|helpers|διάφορα|κοινά|βοηθητικά)$/iu;

const git = (cwd, ...args) => execFileSync(trustedExecutable('git'), args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const splitPaths = (value) => [...new Set(value.split('\0').filter(Boolean))];

function newFileHome(path) {
  const name = posix.basename(path);
  const ext = posix.extname(name).toLowerCase();
  if (path.startsWith('.github/') || path.startsWith('.githooks/')) return 'configuration for the corresponding platform';
  if (ext === '.html') return 'site/pages/source/<section>/ with a reviewed public route';
  if (ext === '.css') return 'site/styles/ or the feature that owns the style';
  if (['.png', '.jpeg', '.jpg', '.webp', '.svg', '.gif', '.mp3', '.mp4', '.webm', '.avif'].includes(ext)) return 'site/media/<section>/ or the feature that owns the media';
  if (ext === '.md') return 'site/docs/ (or .github/ for repository contribution/governance)';
  if (['.json', '.csv', '.pdf'].includes(ext)) return 'the owning content, data, or third-party section';
  return 'the existing owning feature, service, worker, function, or tool folder under site/';
}

function validatePolicy(policy) {
  const sections = ['rootFiles', 'rootGroups', 'siteFiles', 'siteGroups'];
  if (!policy || Object.keys(policy).sort().join() !== [...sections].sort().join()) {
    throw new Error('Invalid layout policy: expected exactly rootFiles, rootGroups, siteFiles and siteGroups');
  }
  for (const section of sections) {
    const entries = policy[section];
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw new Error(`Invalid layout policy section: ${section}`);
    for (const [name, reason] of Object.entries(entries)) {
      if (!name || name === '.' || name === '..' || /[\\/\0\r\n]/.test(name) || typeof reason !== 'string' || reason.trim().length < 8) {
        throw new Error(`Invalid entry in ${section}: ${JSON.stringify(name)}; each entry needs a defined responsibility`);
      }
    }
  }
  for (const prefix of ['root', 'site']) {
    if (Object.keys(policy[prefix + 'Files']).some((name) => Object.hasOwn(policy[prefix + 'Groups'], name))) {
      throw new Error(`Invalid layout policy: duplicate file and group in ${prefix}`);
    }
  }
}

export function inspectLayout({ currentPaths, previousPaths, policy, previousPolicy }) {
  validatePolicy(policy);
  if (previousPolicy) validatePolicy(previousPolicy);
  const problems = [];
  const previous = new Set(previousPaths);
  const encountered = { rootFiles: new Set(), rootGroups: new Set(), siteFiles: new Set(), siteGroups: new Set() };
  const requireEntry = (section, entry, path) => {
    encountered[section].add(entry);
    if (!Object.hasOwn(policy[section], entry)) {
      problems.push(`${JSON.stringify(path)} → move to ${newFileHome(path)}; "${entry}" is outside the approved layout.`);
    }
  };
  for (const path of currentPaths) {
    const parts = path.split('/');
    requireEntry(parts.length === 1 ? 'rootFiles' : 'rootGroups', parts[0], path);
    if (parts[0] === 'site' && parts.length > 1) {
      requireEntry(parts.length === 2 ? 'siteFiles' : 'siteGroups', parts[1], path);
    }
    if (previous.has(path)) continue;
    const keepsExactRootPath = (parts.length === 1 && Object.hasOwn(policy.rootFiles, parts[0]))
      || (parts.length === 2 && parts[0] === 'site' && Object.hasOwn(policy.siteFiles, parts[1]));
    if (!keepsExactRootPath && parts.some((part) => temporaryName.test(part))) {
      problems.push(`${JSON.stringify(path)} → use a persistent descriptive name without version or temporary labels.`);
    }
    if (parts.slice(0, -1).some((part) => genericGroup.test(part))) {
      problems.push(`${JSON.stringify(path)} → use a group with one named responsibility, not a catch-all folder.`);
    }
  }
  for (const [section, entries] of Object.entries(policy)) {
    for (const entry of Object.keys(entries)) {
      if (previousPolicy && !Object.hasOwn(previousPolicy[section], entry)) {
        problems.push(`${section}/${entry} → do not enlarge the allowlist. Move the file to its responsible group; a platform exception requires advance approval and a separately reviewed policy change.`);
      }
      if (!encountered[section].has(entry)) {
        problems.push(`${section}/${entry} → remove this unused entry from ${policyPath}; the allowlist only shrinks.`);
      }
    }
  }
  return problems;
}

export function checkCheckout({ cwd = repo, base = 'HEAD' } = {}) {
  const revision = git(cwd, 'rev-parse', '--verify', '--end-of-options', `${base}^{commit}`).trim();
  const currentPaths = splitPaths(git(cwd, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'));
  // An unstaged deletion may be legitimate. Only files still present are considered, including symlinks.
  const deleted = new Set(splitPaths(git(cwd, 'ls-files', '-z', '--deleted')));
  const previousPaths = splitPaths(git(cwd, 'ls-tree', '-r', '-z', '--name-only', revision));
  const policy = JSON.parse(readFileSync(resolve(cwd, policyPath), 'utf8'));
  const hadPolicy = previousPaths.includes(policyPath);
  const previousPolicy = hadPolicy ? JSON.parse(git(cwd, 'show', `${revision}:${policyPath}`)) : null;
  if (!hadPolicy && revision !== initialBase) {
    throw new Error('The comparison commit must contain the reviewed layout policy.');
  }
  return inspectLayout({ currentPaths: currentPaths.filter((path) => !deleted.has(path)), previousPaths, policy, previousPolicy });
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 2 || args[0] !== '--base')) throw new Error('Usage: node site/tools/ci/root-guard.mjs [--base REV]');
    const problems = checkCheckout({ base: args[1] });
    if (problems.length) {
      console.error('Repository layout check failed:');
      for (const problem of problems) console.error(`  ${problem}`);
      process.exitCode = 1;
    } else {
      console.log('OK · repository and site roots, group placement, filename rules and allowlist checked');
    }
  } catch (error) {
    console.error(`Repository layout check could not run: ${error.message}`);
    process.exitCode = 1;
  }
}
