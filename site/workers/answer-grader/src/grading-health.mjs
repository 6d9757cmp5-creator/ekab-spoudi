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
  const failures = {};
  // Keep the synthetic probes sequential to avoid a burst of model requests.
  for (const [section, sample] of Object.entries(samples)) {
    sections[section] = 'unavailable';
    let reference;
    try {
      reference = await findReference(sample);
      if (typeof reference?.reference !== 'string' || !reference.reference.trim()) {
        failures[section] = 'reference_unavailable';
        continue;
      }
    } catch {
      failures[section] = 'reference_unavailable';
      continue;
    }
    try {
      const result = await gradeAnswer(reference, reference.reference, env);
      if (['correct', 'partial', 'incorrect'].includes(result?.verdict)) {
        sections[section] = 'available';
      } else {
        failures[section] = result?.verdict === 'uncertain' ? 'uncertain_verdict' : 'invalid_verdict';
      }
    } catch (error) {
      // Classify known errors, never log exception details or provider response bodies.
      const message = error?.message;
      failures[section] = message === 'all_ai_limits' || /^provider_http_(?:402|429)$/.test(message)
        ? 'provider_limit'
        : /^provider_http_[45]\d{2}$/.test(message) ? 'provider_http_failure' : 'grading_unavailable';
    }
  }
  if (Object.keys(failures).length) console.warn('Synthetic grading check incomplete', failures);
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

