const statusKey = 'health:grading:v1';
const interval = 6 * 60 * 60 * 1000;

export async function readGradingHealth(env) {
  return await env.GRADES?.get(statusKey, 'json') ?? null;
}

export async function checkGradingHealth(env, samples, findReference, gradeAnswer, force = false, sectionTimeout = 33000) {
  if (!env.GRADES) return null;
  const previous = await readGradingHealth(env);
  if (!force && previous && Date.now() - Date.parse(previous.checkedAt) < interval) return previous;

  const results = [];
  const entries = Object.entries(samples);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(3, entries.length) }, async () => {
    while (next < entries.length) {
      const index = next++;
      const [section, sample] = entries[index];
      results[index] = [section, await checkSection(sample)];
    }
  }));

  async function checkSection(sample) {
    const limit = AbortSignal.timeout(sectionTimeout);
    const timeout = new Promise(resolve => limit.addEventListener('abort', () => resolve('unavailable'), { once: true }));
    const probe = (async () => {
      const reference = await findReference(sample);
      let state = 'unavailable';
      for (let attempt = 0; attempt < 2 && !limit.aborted; attempt++) {
        const result = await gradeAnswer(reference, reference.reference, env).catch(() => null);
        if (result?.verdict === 'correct') return 'available';
        if (result) state = 'inconclusive';
      }
      return state;
    })().catch(() => 'unavailable');
    return Promise.race([probe, timeout]);
  }

  const report = { checkedAt: new Date().toISOString(), sections: Object.fromEntries(results) };
  await env.GRADES.put(statusKey, JSON.stringify(report), { expirationTtl: 86400 });
  return report;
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

