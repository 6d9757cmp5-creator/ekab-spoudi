const statusKey = 'health:grading:v1';
const interval = 6 * 60 * 60 * 1000;

export async function readGradingHealth(env) {
  return await env.GRADES?.get(statusKey, 'json') ?? null;
}

// The AI binding has no documented abort option. Keep each slot until the call settles.
const concurrency = 3;
const bindingTimeout = 10000;
const transientPause = 3000;
function raceWithAbort(promise, signal) {
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    promise.then(
      value => { cleanup(); resolve(value); },
      error => { cleanup(); reject(error); },
    );
  });
}
function createBindingRunner(waitMs, maxPending = concurrency) {
  let pending = 0;
  return async (run, sectionSignal) => {
    sectionSignal.throwIfAborted();
    if (pending >= maxPending) throw new Error('health_binding_busy');
    pending++;
    const timed = new AbortController();
    const timer = setTimeout(() => timed.abort(new Error('health_provider_timeout')), waitMs);
    const call = Promise.resolve().then(() => {
      sectionSignal.throwIfAborted();
      return run();
    });
    const release = () => { pending--; };
    call.then(release, release);
    try {
      return await raceWithAbort(call, AbortSignal.any([sectionSignal, timed.signal]));
    } finally { clearTimeout(timer); }
  };
}
export async function checkGradingHealth(env, samples, findReference, gradeAnswer, force = false, sectionTimeout = 33000, bindingWait = bindingTimeout) {
  if (!env.GRADES) return null;
  const previous = await readGradingHealth(env);
  if (!force && previous && Date.now() - Date.parse(previous.checkedAt) < interval) return previous;
  const results = [];
  const failures = {};
  const providers = {};
  const runBinding = createBindingRunner(bindingWait);
  const entries = Object.entries(samples);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, async () => {
    while (next < entries.length) {
      const index = next++;
      const [section, sample] = entries[index];
      const [state, reason, attempts] = await checkSection(sample);
      results[index] = [section, state];
      if (reason) failures[section] = reason;
      if (reason && attempts?.length) providers[section] = [...new Set(attempts)];
    }
  }));
  async function checkSection(sample) {
    const deadline = new AbortController();
    const signal = deadline.signal;
    const timer = setTimeout(() => deadline.abort(new Error('health_section_timeout')), sectionTimeout);
    let state = 'unavailable';
    let reason = 'grading_unavailable';
    const attempts = [];
    try {
      const probe = (async () => {
        let reference;
        try {
          reference = await findReference(sample);
          if (typeof reference?.reference !== 'string' || !reference.reference.trim()) return ['unavailable', 'reference_unavailable'];
        } catch { return ['unavailable', 'reference_unavailable']; }
        for (let attempt = 0; attempt < 2; attempt++) {
          signal.throwIfAborted();
          try {
            const result = await gradeAnswer(reference, reference.reference, env, { signal, runBinding, attempts });
            signal.throwIfAborted();
            if (result?.verdict === 'correct') return ['available'];
            if (result) { state = 'inconclusive'; reason = 'inconclusive'; attempts.push('result:' + (['partial', 'incorrect', 'uncertain'].includes(result.verdict) ? result.verdict : 'other')); }
          } catch (error) {
            if (signal.aborted) throw signal.reason;
            if (state !== 'inconclusive') {
              if (error?.message === 'health_provider_timeout' || error?.message === 'health_binding_busy' || error?.name === 'TimeoutError') reason = 'provider_timeout';
              else if (reason !== 'provider_timeout' && error?.message === 'all_ai_limits') reason = 'provider_limit';
            }
            // Every provider already failed outright: an immediate second round would only spend
            // the free daily allowance that students need. A timeout, an inconclusive grade or a
            // momentary server error (5xx) may retry once, after a short pause, as a student would.
            const transient = attempts.some(code => /:http_5\d\d$/.test(code));
            if (state !== 'inconclusive' && reason !== 'provider_timeout' && !transient) break;
            if (transient && attempt === 0) await new Promise(resolve => setTimeout(resolve, transientPause));
          }
        }
        return [state, reason, attempts];
      })();
      return await raceWithAbort(probe, signal);
    } catch { return [state, signal.aborted ? 'section_timeout' : reason, attempts]; }
    finally { clearTimeout(timer); }
  }
  if (Object.keys(failures).length) console.warn('Synthetic grading check incomplete', failures);
  const report = { checkedAt: new Date().toISOString(), sections: Object.fromEntries(results) };
  await env.GRADES.put(statusKey, JSON.stringify(report), { expirationTtl: 86400 });
  // Only the authenticated forced probe receives the fixed diagnostic codes.
  return force ? { ...report, diagnostics: failures, ...(Object.keys(providers).length ? { providers } : {}) } : report;
}

export async function mayRunGradingHealth(request, env) {
  const credential = request.headers.get('Authorization');
  if (!env.GRADING_HEALTH_TOKEN || !credential) return false;
  const encoder = new TextEncoder();
  const digest = value => crypto.subtle.digest('SHA-256', encoder.encode(value));
  const [presented, expected] = await Promise.all([
    digest(credential), digest('Bearer ' + env.GRADING_HEALTH_TOKEN),
  ]);
  const actualBytes = new Uint8Array(presented);
  const expectedBytes = new Uint8Array(expected);
  let difference = 0;
  for (let i = 0; i < expectedBytes.length; i++) difference |= actualBytes[i] ^ expectedBytes[i];
  return difference === 0;
}

