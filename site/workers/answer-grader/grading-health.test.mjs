import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { checkGradingHealth } from './src/grading-health.mjs';

test('records only known failure categories without changing the public report', async () => {
  const values = new Map();
  const env = {
    GRADES: {
      get: async key => JSON.parse(values.get(key) ?? 'null'),
      put: async (key, value) => values.set(key, value),
    },
  };
  const names = ['available', 'missing', 'blank', 'uncertain', 'invalid', 'limit', 'http', 'other'];
  const samples = Object.fromEntries(names.map(name => [name, name]));
  const warn = mock.method(console, 'warn', () => {});
  try {
    const report = await checkGradingHealth(env, samples, async sample => {
      if (sample === 'missing') throw new Error('private reference data');
      return { sample, reference: sample === 'blank' ? ' ' : 'private answer text' };
    }, async ({ sample }, answer) => {
      assert.equal(answer, 'private answer text');
      switch (sample) {
        case 'available': return { verdict: 'correct' };
        case 'uncertain': return { verdict: 'uncertain', explanation: 'private explanation' };
        case 'invalid': return { verdict: 'private invalid payload' };
        case 'limit': throw new Error('all_ai_limits');
        case 'http': throw new Error('provider_http_503');
        default: throw new Error('private provider details');
      }
    }, true);

    assert.deepEqual(Object.keys(report), ['checkedAt', 'sections']);
    assert.deepEqual(report.sections, Object.fromEntries(names.map(name => [
      name, name === 'available' ? 'available' : 'unavailable',
    ])));
    assert.deepEqual(JSON.parse(values.get('health:grading:v1')), report);
    assert.deepEqual(warn.mock.calls.map(call => call.arguments), [[
      'Synthetic grading check incomplete',
      {
        missing: 'reference_unavailable', blank: 'reference_unavailable',
        uncertain: 'uncertain_verdict', invalid: 'invalid_verdict',
        limit: 'provider_limit', http: 'provider_http_failure', other: 'grading_unavailable',
      },
    ]]);
    const cached = await checkGradingHealth(env, samples, async () => assert.fail('cached'),
      async () => assert.fail('cached'));
    assert.deepEqual(cached, report);
    assert.equal(warn.mock.callCount(), 1);
  } finally {
    warn.mock.restore();
  }
});
