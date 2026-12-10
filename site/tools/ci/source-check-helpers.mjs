import assert from 'node:assert/strict';

// Shared checks for the passage-level source registries (docs/*-source-check-*.json).
export function assertRegistryCovers(report, ids) {
  assert.deepEqual(report.items.map(i => i.id), ids);
  assert.equal(report.total, ids.length);
}

export function assertCheckedShare(report, total, minShare) {
  const checked = report.items.filter(i => i.status === 'checked');
  assert.equal(report.checked, checked.length);
  assert.ok(checked.length / total >= minShare, `only ${checked.length} of ${total}`);
}

export function assertTrustedEvidence(report, trustedHosts) {
  for (const i of report.items.filter(x => x.status === 'checked')) {
    assert.ok(i.evidence.length, `${i.id}: no evidence`);
    for (const e of i.evidence) {
      const url = new URL(e.url);
      assert.ok(url.protocol === 'https:' && trustedHosts.has(url.host), `${i.id}: ${e.url}`);
      assert.ok(e.section && e.quote && e.quote.length >= 20, `${i.id}: weak evidence`);
    }
  }
}
