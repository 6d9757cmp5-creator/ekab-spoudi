import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countStats } from './build-stats.mjs';

test('every README count is a positive Greek-formatted number', () => {
  const stats = countStats();
  assert.deepEqual(Object.keys(stats), ['eoppep', 'saekQuestions', 'saekCourses', 'pages', 'lexicon']);
  for (const value of Object.values(stats)) assert.match(value, /^[1-9]\d{0,2}(\.\d{3})*$/);
});
