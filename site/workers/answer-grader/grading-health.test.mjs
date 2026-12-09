import test from 'node:test';
import assert from 'node:assert/strict';
import { checkGradingHealth } from './src/grading-health.mjs';
import { requestFreeGrade } from '../../functions/answer-grader/free-providers.js';

function storage() {
  let stored = null;
  return { GRADES: { get: async () => stored, put: async (_key, value) => { stored = JSON.parse(value); } } };
}

test('only correct passes; public results and private diagnostics do not include answer data', async t => {
  const env = storage();
  const warn = t.mock.method(console, 'warn', () => {});
  const samples = { correct: 'correct', partial: 'partial', incorrect: 'incorrect', uncertain: 'uncertain', empty: 'empty', exception: 'exception' };
  const report = await checkGradingHealth(env, samples,
    sample => ({ reference: sample === 'empty' ? '' : 'sample answer', sample }),
    async ({ sample }) => {
      if (sample === 'exception') throw new Error('test provider error contents');
      return { verdict: sample, text: 'sample answer content' };
    }, true);
  assert.deepEqual(Object.keys(report), ['checkedAt', 'sections', 'diagnostics', 'providers']);
  assert.deepEqual(report.sections, { correct: 'available', partial: 'inconclusive', incorrect: 'inconclusive', uncertain: 'inconclusive', empty: 'unavailable', exception: 'unavailable' });
  // Provider codes are fixed words: the verdict of an inconclusive try, never answer or error text.
  assert.deepEqual(report.providers, { partial: ['result:partial'], incorrect: ['result:incorrect'], uncertain: ['result:uncertain'] });
  assert.equal(JSON.stringify(report.providers).includes('contents'), false);
  const { diagnostics, providers: _providers, ...publicReport } = report;
  assert.deepEqual(await env.GRADES.get(), publicReport);
  assert.equal(Object.hasOwn(await env.GRADES.get(), 'diagnostics'), false);
  assert.deepEqual(diagnostics, warn.mock.calls[0].arguments[1]);
  assert.deepEqual(warn.mock.calls.map(x => x.arguments), [['Synthetic grading check incomplete', { partial: 'inconclusive', incorrect: 'inconclusive', uncertain: 'inconclusive', empty: 'reference_unavailable', exception: 'grading_unavailable' }]]);
});

test('section deadline aborts waiting and does not retry or publish a late correct verdict', async t => {
  const env = storage();
  const warn = t.mock.method(console, 'warn', () => {});
  let release, observedSignal, attempts = 0;
  const report = await checkGradingHealth(env, { slow: {} }, () => ({ reference: 'x' }),
    async (_ref, _answer, _env, { signal }) => {
      attempts++;
      observedSignal = signal;
      return new Promise(resolve => { release = resolve; });
    }, true, 15);
  assert.equal(observedSignal.aborted, true);
  assert.equal(report.sections.slow, 'unavailable');
  assert.deepEqual(warn.mock.calls[0].arguments[1], { slow: 'section_timeout' });
  release({ verdict: 'correct' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(attempts, 1);
  const { diagnostics, ...publicReport } = report;
  assert.deepEqual(await env.GRADES.get(), publicReport);
  assert.equal(Object.hasOwn(await env.GRADES.get(), 'diagnostics'), false);
  assert.deepEqual(diagnostics, warn.mock.calls[0].arguments[1]);
});

test('an earlier inconclusive result survives a timeout on the retry', async t => {
  const env = storage();
  const warn = t.mock.method(console, 'warn', () => {});
  let attempts = 0;
  const report = await checkGradingHealth(env, { slow: {} }, () => ({ reference: 'x' }), async () => {
    if (++attempts === 1) return { verdict: 'partial' };
    return new Promise(() => {});
  }, true, 15);
  assert.equal(attempts, 2);
  assert.equal(report.sections.slow, 'inconclusive');
  assert.deepEqual(warn.mock.calls[0].arguments[1], { slow: 'section_timeout' });
});

test('noncancellable bindings keep their permits while later sections can use a fallback', async t => {
  const env = storage();
  const warn = t.mock.method(console, 'warn', () => {});
  const releases = [];
  let started = 0;
  const samples = Object.fromEntries(Array.from({ length: 7 }, (_, i) => ['s' + i, i]));
  const report = await checkGradingHealth(env, samples, sample => ({ reference: 'x', sample }),
    async ({ sample }, _answer, _env, { signal, runBinding }) => {
      try {
        return await runBinding(() => {
          started++;
          return new Promise(resolve => releases.push(resolve));
        }, signal);
      } catch (error) {
        if (sample >= 3) return { verdict: 'correct' };
        throw error;
      }
    }, true, 250, 10);
  assert.equal(started, 3);
  assert.deepEqual(report.sections, {s0:'unavailable',s1:'unavailable',s2:'unavailable',s3:'available',s4:'available',s5:'available',s6:'available'});
  assert.deepEqual(warn.mock.calls[0].arguments[1], { s0: 'provider_timeout', s1: 'provider_timeout', s2: 'provider_timeout' });
  for (const release of releases) release({ verdict: 'correct' });
});

test('provider attempts reported by the grader reach the private probe only', async t => {
  const env = storage();
  t.mock.method(console, 'warn', () => {});
  const report = await checkGradingHealth(env, { s: {} }, () => ({ reference: 'x' }),
    async (_ref, _answer, _env, { attempts }) => {
      attempts.push('binding_gemma:invalid_json', 'groq:http_429');
      throw new Error('free_unavailable');
    }, true);
  assert.deepEqual(report.providers, { s: ['binding_gemma:invalid_json', 'groq:http_429'] });
  assert.equal(report.diagnostics.s, 'grading_unavailable');
  assert.equal(Object.hasOwn(await env.GRADES.get(), 'providers'), false);
});

test('an outright failure of every provider is not retried at once', async t => {
  const env = storage();
  t.mock.method(console, 'warn', () => {});
  let calls = 0;
  const report = await checkGradingHealth(env, { s: {} }, () => ({ reference: 'x' }), async () => {
    calls++;
    throw new Error('all_ai_limits');
  }, true);
  assert.equal(calls, 1);
  assert.equal(report.diagnostics.s, 'provider_limit');
});

test('a momentary server error is retried once, a limit is not', async t => {
  const env = storage();
  t.mock.method(console, 'warn', () => {});
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let calls = 0;
  const pending = checkGradingHealth(env, { busy: {} }, () => ({ reference: 'x' }), async (_ref, _answer, _env, { attempts }) => {
    calls++;
    if (calls === 1) { attempts.push('groq:http_429', 'gemini:http_503'); throw new Error('provider_http_503'); }
    return { verdict: 'correct' };
  }, true);
  for (let i = 0; i < 5 && calls < 2; i++) { await new Promise(resolve => setImmediate(resolve)); t.mock.timers.tick(3000); }
  const report = await pending;
  assert.equal(calls, 2);
  assert.equal(report.sections.busy, 'available');
});

test('only a provided health signal cancels a provider early', async t => {
  const messages = [{ content: 'system' }, { content: 'content' }];
  const provider = { id: 'gemini', key: 'test', url: 'https://example.invalid' };
  const responses = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    responses.push(init.signal);
    if (init.signal.aborted) throw init.signal.reason;
    return { ok: true, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"verdict":"correct"}' }] } }] }) };
  });
  assert.deepEqual(await requestFreeGrade(provider, messages), {verdict:'correct'});
  assert.equal(responses[0].aborted, false);
  await assert.rejects(requestFreeGrade(provider, messages, AbortSignal.abort(new Error('stopped'))), /stopped/);
  assert.equal(responses[1].aborted, true);
});
