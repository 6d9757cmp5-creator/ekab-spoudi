/** Resolve required tools from installation directories, never a caller's PATH. */
import { accessSync, constants, statSync } from 'node:fs';
import { join } from 'node:path';

const POSIX_DIRS = Object.freeze({
  linux: ['/usr/bin', '/bin', '/usr/local/bin'],
  darwin: ['/usr/bin', '/opt/homebrew/bin', '/usr/local/bin'],
  freebsd: ['/usr/bin', '/usr/local/bin'],
});
const TOOLS = Object.freeze(['git', 'pdfinfo', 'pdftotext']);

export function trustedExecutable(tool) {
  if (!TOOLS.includes(tool)) throw new Error('Unsupported executable');
  const platform = process.platform;
  let candidates;
  if (platform === 'win32') {
    // Official Git for Windows and the standard machine-wide Poppler layout.
    const programs = ['C:\\Program Files', 'C:\\Program Files (x86)'];
    const dirs = programs.flatMap(root => tool === 'git'
      ? [join(root, 'Git', 'cmd'), join(root, 'Git', 'bin')]
      : [join(root, 'poppler', 'Library', 'bin'), join(root, 'poppler', 'bin')]);
    candidates = dirs.map(dir => join(dir, tool + '.exe'));
  } else {
    candidates = (POSIX_DIRS[platform] || []).map(dir => join(dir, tool));
  }
  for (const candidate of candidates) {
    try {
      if (!statSync(candidate).isFile()) continue;
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error?.code)) throw error;
    }
  }
  throw new Error(`Required tool ${tool} was not found in a standard system installation directory`);
}
