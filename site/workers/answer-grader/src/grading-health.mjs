const statusKey = 'health:grading:v1';
const interval = 6 * 60 * 60 * 1000;

export async function readGradingHealth(env) {
  return await env.GRADES?.get(statusKey, 'json') ?? null;
}

export async function checkGradingHealth(env, samples, findReference, gradeAnswer, force = false) {
  if (!env.GRADES) return null;
  const previous = await readGradingHealth(env);
  if (!force && previous && Date.now() - Date.parse(previous.checkedAt) < interval) return previous;

  const sections = {};
  // Keep the synthetic probes sequential to avoid a burst of model requests.
  for (const [section, sample] of Object.entries(samples)) {
    sections[section] = 'unavailable';
    try {
      const reference = await findReference(sample);
      // Retry an unconfirmed positive control once before reporting the outcome.
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = await gradeAnswer(reference, reference.reference, env).catch(() => null);
        if (result?.verdict === 'correct') {
          sections[section] = 'available';
          break;
        }
        if (result) sections[section] = 'inconclusive';
      }
    } catch {
      // The public report intentionally has no exception messages or provider details.
    }
  }
  const report = { checkedAt: new Date().toISOString(), sections };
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

