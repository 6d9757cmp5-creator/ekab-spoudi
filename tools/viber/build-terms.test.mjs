/* The table the Worker answers from must fold the same way the Worker folds, or a student writes a
   term with accents and gets silence.

   Run: node --test tools/viber/build-terms.test.mjs
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { build, fold } from './build-terms.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const source = JSON.parse(readFileSync(join(ROOT, 'medical-terms.json'), 'utf8'));
const { entries, index } = build(source);

test('every term in the source reaches the table', () => {
  const withDefinition = (source.items || []).filter(i => i && i.term && i.definition);
  assert.equal(entries.length, withDefinition.length);
  assert.ok(entries.length >= 200, `only ${entries.length} terms`);
});

test('accents, capitals and final sigma all find the same term', () => {
  const look = s => entries[index[fold(s)]];
  const stroke = look('Αγγειακό εγκεφαλικό επεισόδιο');
  assert.ok(stroke, 'the term itself does not resolve');
  assert.equal(look('αγγειακο εγκεφαλικο επεισοδιο'), stroke);
  assert.equal(look('ΑΓΓΕΙΑΚΟ ΕΓΚΕΦΑΛΙΚΟ ΕΠΕΙΣΟΔΙΟ'), stroke);
  assert.equal(look('  Αγγειακό   Εγκεφαλικό   Επεισόδιο  '), stroke);
});

test('a symbol and the English name reach the term', () => {
  assert.ok(entries[index[fold('ΑΕΕ')]], 'the symbol ΑΕΕ does not resolve');
  assert.ok(entries[index[fold('stroke')]], 'the English name does not resolve');
});

test('every entry carries a definition, and every key points at a real entry', () => {
  for (const e of entries) {
    assert.ok(e.t && e.d, `an entry without term or definition: ${JSON.stringify(e).slice(0, 80)}`);
  }
  for (const [key, at] of Object.entries(index)) {
    assert.ok(entries[at], `key "${key}" points at nothing`);
  }
});

test('the generated file on disk matches what the builder makes now', () => {
  const onDisk = readFileSync(join(ROOT, 'workers', 'answer-grader', 'src', 'viber-terms.js'), 'utf8');
  assert.ok(onDisk.includes(`export const TERMS=${JSON.stringify(entries)}`),
    'run node tools/viber/build-terms.mjs: the table is stale');
});
