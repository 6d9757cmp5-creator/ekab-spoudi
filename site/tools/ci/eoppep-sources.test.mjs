import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const items = JSON.parse(readFileSync(new URL('../../official_questions.json', import.meta.url), 'utf8'));
const report = JSON.parse(readFileSync(new URL('../../docs/eoppep-source-check-2026-12-10.json', import.meta.url), 'utf8'));
const priority = JSON.parse(readFileSync(new URL('../../content/eoppep/priority-questions.json', import.meta.url), 'utf8'));
const checked = items.filter(i => /^checked-\d{4}-\d{2}-\d{2}$/.test(i.sourceCheck || ''));
const TRUSTED_HOSTS = new Set([
  'openstax.org', 'medlineplus.gov', 'www.resus.org.uk', 'www.nice.org.uk', 'www.who.int', 'wtcs.pressbooks.pub',
  'www.nhs.uk', 'www.cdc.gov', 'wwwn.cdc.gov', 'archive.cdc.gov', 'www.gov.uk', 'telehealth.hhs.gov', 'www.faa.gov',
  'www.merckmanuals.com', 'www.msdmanuals.com', 'www.medicines.org.uk', 'diabetes.org', 'www.brit-thoracic.org.uk',
  'www.glasgowcomascale.org', 'orthoinfo.aaos.org', 'www.orthoinfo.org', 'litfl.com', 'www.hamilton-medical.com', 'www.ambuusa.com',
]);

test('at least 95% of ΕΟΠΠΕΠ answers are checked against an open source passage', () => {
  assert.equal(items.length, 314);
  assert.ok(checked.length / items.length >= 0.95, `only ${checked.length} of ${items.length}`);
});

test('every checked answer links a trusted source page with a verbatim passage', () => {
  for (const i of checked) {
    const pc = i.sourceReview?.passageCheck;
    assert.ok(pc && pc.status === 'checked' && pc.evidence?.length, `${i.id}: no passage check`);
    assert.equal(i.sourceReview.status, 'documented_source_check', `${i.id}: status`);
    assert.equal(i.sourceUrl, pc.evidence[0].url, `${i.id}: sourceUrl differs from evidence`);
    for (const e of pc.evidence) {
      const url = new URL(e.url);
      assert.ok(url.protocol === 'https:' && TRUSTED_HOSTS.has(url.host), `${i.id}: ${e.url}`);
      assert.ok(e.section && e.quote && e.quote.length >= 20, `${i.id}: weak evidence`);
    }
  }
});

test('the evidence report matches the data and the priority list is in sync', () => {
  const byId = new Map(report.items.map(r => [r.id, r]));
  for (const i of items) {
    const r = byId.get(i.id);
    assert.ok(r, `${i.id}: missing from report`);
    assert.equal(r.status === 'checked', checked.includes(i), `${i.id}: report status`);
  }
  assert.equal(report.checked, checked.length);
  const pById = new Map(priority.items.map(p => [p.id, p]));
  for (const i of checked) {
    const p = pById.get(i.id);
    if (!p) continue;
    assert.equal(p.sourceUrl, i.sourceUrl, `${i.id}: priority sourceUrl`);
    assert.equal(p.auditStatus, 'documented_source_check', `${i.id}: priority status`);
  }
});
