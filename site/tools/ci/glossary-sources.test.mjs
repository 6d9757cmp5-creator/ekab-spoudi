import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const glossary = JSON.parse(readFileSync(new URL('../../medical-terms.json', import.meta.url), 'utf8'));
const items = glossary.items;
const checked = items.filter(t => t.sourceType === 'direct-section');
const TRUSTED = /^https:\/\/(medlineplus\.gov|www\.cancer\.gov|openstax\.org|www\.resus\.org\.uk|www\.nist\.gov|www\.ncbi\.nlm\.nih\.gov|www\.nhlbi\.nih\.gov)\//;

test('at least 90% of the glossary is checked against a source at its exact section', () => {
  assert.ok(checked.length / items.length >= 0.9, `only ${checked.length} of ${items.length}`);
});

test('every checked term names its source page, section, version and the day it was checked', () => {
  for (const t of checked) {
    assert.match(t.source, TRUSTED, `${t.term}: source ${t.source}`);
    assert.ok(t.sourceSection && t.sourceVersion, `${t.term}: section or version missing`);
    assert.match(t.sourceCrosscheck || '', /^\d{4}-\d{2}-\d{2}-primary-section$/, `${t.term}: no check date`);
    assert.ok(t.definition && t.definition.length <= 400, `${t.term}: definition`);
  }
});

test('no term is listed twice', () => {
  const keys = items.map(t => `${t.term}|${t.en}`);
  assert.equal(new Set(keys).size, keys.length);
});
