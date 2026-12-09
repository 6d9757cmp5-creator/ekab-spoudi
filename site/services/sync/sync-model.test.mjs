import test from 'node:test';
import assert from 'node:assert/strict';
import { captureEdits, mergeEntries, visibleEntries, validateManifest, SCHEMA } from './sync-model.js';

const key = 'x:saek-exams';
const id = 'saek-01-1';
const a = 'a'.repeat(32);
const b = 'b'.repeat(32);
const c = 'c'.repeat(32);
const history = (correct, lastAt = 1000) => ({ [id]: { correct, partial: 0, incorrect: 0, lastAt } });
const number = entries => visibleEntries(entries)[key][id].correct;

test('two devices add attempts after sharing an existing count', () => {
  const prior = { [key]: history(4) };
  const migrated = captureEdits({}, {}, prior, a, 1000);
  assert.equal(number(migrated), 4);
  const local = captureEdits(migrated, prior, { [key]: history(5, 2000) }, a, 2000);
  const remote = captureEdits(migrated, prior, { [key]: history(5, 3000) }, b, 3000);
  const merged = mergeEntries(local, remote);
  assert.deepEqual(mergeEntries(remote, local), merged);
  assert.equal(number(merged), 6);
  assert.equal(number(mergeEntries(merged, remote)), 6);
  assert.equal(number(mergeEntries(merged, local)), 6);
  const another = captureEdits(merged, visibleEntries(merged), { [key]: history(7, 4000) }, c, 4000);
  assert.equal(number(mergeEntries(another, merged)), 7);
  assert.doesNotThrow(() => validateManifest({ schema: SCHEMA, userId: 'test', device: a, entries: another }, 'test'));
  const forged = structuredClone(another);
  forged[key].exam.devices[c][id].correct = 4;
  assert.throws(() => validateManifest({ schema: SCHEMA, userId: 'test', device: a, entries: forged }, 'test'), /invalid-cloud-data/);
});

test('legacy histories preserve their observed total without guessing duplicates', () => {
  const prior = { [key]: history(4) };
  const legacy = { [key]: { v: prior[key], clock: { [a]: 1 }, at: 1000, writer: a, retired: [] } };
  const tracked = captureEdits(legacy, prior, { [key]: history(5, 2000) }, b, 2000);
  assert.equal(number(mergeEntries(legacy, tracked)), 5);
  const newer = { [key]: { v: history(6, 3000), clock: { [a]: 2 }, at: 3000, writer: a, retired: [] } };
  assert.equal(number(mergeEntries(newer, tracked)), 6);
});

test('mixed-version snapshots merge independently of delivery order', () => {
  const prior = { [key]: history(4) };
  const common = captureEdits({}, {}, prior, a, 1000);
  const local = captureEdits(common, prior, { [key]: history(5, 2000) }, a, 2000);
  const remote = captureEdits(common, prior, { [key]: history(5, 3000) }, b, 3000);
  const legacy = { [key]: { v: history(7, 4000), clock: { [c]: 1 }, at: 4000, writer: c, retired: [] } };
  const first = mergeEntries(mergeEntries(local, remote), legacy);
  const second = mergeEntries(mergeEntries(local, legacy), remote);
  assert.deepEqual(first, second);
  assert.equal(number(first), 7);
  const next = captureEdits(first, visibleEntries(first), { [key]: history(8, 5000) }, a, 5000);
  assert.equal(number(mergeEntries(next, legacy)), 8);
});
