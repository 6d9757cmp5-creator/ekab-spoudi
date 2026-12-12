#!/usr/bin/env node
/** Count the study material and write readme-stats.json for the README badges. */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPageRoutes } from '../ci/page-layout.mjs';

const site = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = path => JSON.parse(readFileSync(join(site, path), 'utf8'));
const greek = n => n.toLocaleString('el-GR');

export function countStats() {
  const eoppep = read('content/eoppep/priority-questions.json').items.length;
  const mcq = read('content/saek/exam-mcq.json');
  const saekQuestions = Object.values(mcq).reduce((sum, list) => sum + list.length, 0);
  const saekCourses = new Set(Object.keys(mcq).map(key => key.split('-').slice(0, 2).join('-'))).size;
  const lexicon = read('content/glossary/medical-lexicon.json').items.length;
  const pages = readPageRoutes(site).length;
  const raw = { eoppep, saekQuestions, saekCourses, pages, lexicon };
  for (const [key, value] of Object.entries(raw)) {
    if (!Number.isInteger(value) || value <= 0) throw Error('Empty count: ' + key);
  }
  return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, greek(value)]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  const stats = countStats();
  const text = JSON.stringify(stats, null, 2) + '\n';
  if (out) writeFileSync(out, text); else process.stdout.write(text);
}
