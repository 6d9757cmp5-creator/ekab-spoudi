import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { assertRegistryCovers, assertCheckedShare, assertTrustedEvidence } from './source-check-helpers.mjs';

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['farmaka-catalog.js', 'farmaka-clinical-2026.js']) {
  vm.runInContext(readFileSync(new URL(`../pharmacology/${f}`, import.meta.url), 'utf8'), ctx);
}
const ids = JSON.parse(JSON.stringify(ctx.window.EKAB_PHARMA.medicines.map(m => m.id)));
const report = JSON.parse(readFileSync(new URL('../../docs/pharmacology-source-check-2026-12-10.json', import.meta.url), 'utf8'));
const TRUSTED_HOSTS = new Set(['www.resus.org.uk', 'openstax.org', 'www.brit-thoracic.org.uk', 'www.merckmanuals.com', 'www.nice.org.uk', 'medlineplus.gov', 'www.who.int']);

test('pharmacology source registry: coverage, share and trusted passages', () => {
  assertRegistryCovers(report, ids);
  assertCheckedShare(report, ids.length, 0.95);
  assertTrustedEvidence(report, TRUSTED_HOSTS);
});
