import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bank = JSON.parse(readFileSync(new URL('../../content/saek/exam-bank.json', import.meta.url), 'utf8'));
const report = JSON.parse(readFileSync(new URL('../../docs/saek-bank-source-check-2026-12-10.json', import.meta.url), 'utf8'));
const items = bank.items;
const checked = items.filter(i => /^checked-\d{4}-\d{2}-\d{2}$/.test(i.sourceCheck || ''));
const TRUSTED_HOSTS = new Set(['openstax.org', 'medlineplus.gov', 'www.resus.org.uk', 'www.cdc.gov', 'archive.cdc.gov', 'www.cdcfoundation.org', 'www.who.int', 'www.nhs.uk', 'www.hse.gov.uk', 'ico.org.uk', 'www.gov.uk', 'csrc.nist.gov', 'www.fda.gov', 'www.hcpc-uk.org', 'psnet.ahrq.gov', 'wtcs.pressbooks.pub']);

test('at least 95% of SAEK bank answers are checked against an open source', () => {
  assert.ok(checked.length / items.length >= 0.95, `only ${checked.length} of ${items.length}`);
});

test('every checked answer names a trusted source page and section', () => {
  for (const i of checked) {
    for (const u of [i.source, i.sourceAlso].filter(Boolean)) {
      const url = new URL(u);
      assert.ok(url.protocol === 'https:' && TRUSTED_HOSTS.has(url.host), `${i.id}: ${u}`);
    }
    assert.ok(i.sourceSection, `${i.id}: no section`);
  }
});

test('the evidence file holds a verbatim passage for every checked answer', () => {
  const byId = new Map(report.items.map(r => [r.id, r]));
  for (const i of checked) {
    const r = byId.get(i.id);
    assert.ok(r && r.status === 'checked' && r.evidence.length, `${i.id}: no evidence`);
    for (const e of r.evidence) assert.ok(e.quote && e.quote.length >= 20 && e.url && e.section, `${i.id}: weak evidence`);
  }
  assert.equal(report.checked, checked.length);
});
