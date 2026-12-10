import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
const report = JSON.parse(readFileSync(new URL('../../docs/global-standard-source-check-2026-12-10.json', import.meta.url), 'utf8'));
const ids = data.exams.flatMap(e => e.questions.map((q, i) => q.id || `${e.key}#${i}`));
const TRUSTED_HOSTS = new Set([
  'www.resus.org.uk', 'www.nice.org.uk', 'www.merckmanuals.com', 'openstax.org', 'medlineplus.gov', 'litfl.com',
  'wwwn.cdc.gov', 'www.cdc.gov', 'www.nhs.uk', 'www.brit-thoracic.org.uk', 'www.medicines.org.uk', 'www.who.int',
  'www.faa.gov', 'www.ahrq.gov', 'psnet.ahrq.gov', 'uotinitiative.org', 'wtcs.pressbooks.pub',
]);

test('the registry covers every global-standard question', () => {
  assert.deepEqual(report.items.map(i => i.id), ids);
  assert.equal(report.total, ids.length);
});

test('at least 85% of global-standard questions are checked against an open source passage', () => {
  const checked = report.items.filter(i => i.status === 'checked');
  assert.equal(report.checked, checked.length);
  assert.ok(checked.length / ids.length >= 0.85, `only ${checked.length} of ${ids.length}`);
});

test('every checked question has a verbatim passage from a trusted source', () => {
  for (const i of report.items.filter(x => x.status === 'checked')) {
    assert.ok(i.evidence.length, `${i.id}: no evidence`);
    for (const e of i.evidence) {
      const url = new URL(e.url);
      assert.ok(url.protocol === 'https:' && TRUSTED_HOSTS.has(url.host), `${i.id}: ${e.url}`);
      assert.ok(e.section && e.quote && e.quote.length >= 20, `${i.id}: weak evidence`);
    }
  }
});

test('answers corrected against RCUK/ERC 2025 stay corrected', () => {
  const text = JSON.stringify(data);
  assert.ok(!text.includes('0 επινεφρίνη/αμιοδαρόνη'), 'hypothermia: amiodarone loading dose is given below 30°C');
  assert.ok(!text.includes('ή Διπλής Διαδοχικής Εξωτερικής Απινίδωσης'), 'refractory VF: DSED is not recommended routinely');
});
