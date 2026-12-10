import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['farmaka-catalog.js', 'farmaka-clinical-2026.js']) {
  vm.runInContext(readFileSync(new URL(`../pharmacology/${f}`, import.meta.url), 'utf8'), ctx);
}
const medicines = JSON.parse(JSON.stringify(ctx.window.EKAB_PHARMA.medicines));
const report = JSON.parse(readFileSync(new URL('../../docs/pharmacology-source-check-2026-12-10.json', import.meta.url), 'utf8'));
const TRUSTED_HOSTS = new Set(['www.resus.org.uk', 'openstax.org', 'www.brit-thoracic.org.uk', 'www.merckmanuals.com', 'www.nice.org.uk', 'medlineplus.gov', 'www.who.int']);

test('the registry covers every pharmacology card', () => {
  assert.equal(report.items.length, medicines.length);
  assert.deepEqual(report.items.map(i => i.id), medicines.map(m => m.id));
  assert.equal(report.total, medicines.length);
});

test('at least 95% of pharmacology cards are checked against an open source passage', () => {
  const checked = report.items.filter(i => i.status === 'checked');
  assert.equal(report.checked, checked.length);
  assert.ok(checked.length / medicines.length >= 0.95, `only ${checked.length} of ${medicines.length}`);
});

test('every checked card has a verbatim passage from a trusted source', () => {
  for (const i of report.items.filter(x => x.status === 'checked')) {
    assert.ok(i.evidence.length, `${i.id}: no evidence`);
    for (const e of i.evidence) {
      const url = new URL(e.url);
      assert.ok(url.protocol === 'https:' && TRUSTED_HOSTS.has(url.host), `${i.id}: ${e.url}`);
      assert.ok(e.section && e.quote && e.quote.length >= 20, `${i.id}: weak evidence`);
    }
  }
});
