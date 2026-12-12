import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertRegistryCovers, assertCheckedShare, assertTrustedEvidence } from './source-check-helpers.mjs';

const data = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
const report = JSON.parse(readFileSync(new URL('../../docs/global-standard-source-check-2026-12-10.json', import.meta.url), 'utf8'));
const ids = data.exams.flatMap(e => e.questions.map(q => q.id));
const TRUSTED_HOSTS = new Set([
  'www.resus.org.uk', 'www.nice.org.uk', 'www.merckmanuals.com', 'openstax.org', 'medlineplus.gov', 'litfl.com',
  'wwwn.cdc.gov', 'www.cdc.gov', 'www.nhs.uk', 'www.brit-thoracic.org.uk', 'www.medicines.org.uk', 'www.who.int',
  'www.faa.gov', 'www.ahrq.gov', 'psnet.ahrq.gov', 'uotinitiative.org', 'wtcs.pressbooks.pub',
  'patient.info', 'www.dovepress.com', 'naemsp.org', 'cgo.mod.uk', 'www.medschool.umaryland.edu', 'rebelem.com',
  'emdaily1.cooperhealth.org', 'www.aorn.org', 'www.respiratorytherapyzone.com', 'www.acep.org', 'clinicaltrials.gov',
  'emcrit.org', 'journal.hep.com.cn',
]);

test('every lesson and set question has its own id, so answers and progress are kept', () => {
  const all = [...data.levels.flatMap(l => l.lessons.flatMap(x => x.quiz.map(q => q.id))), ...ids];
  assert.ok(all.every(id => typeof id === 'string' && /^[A-Za-z0-9][\w.-]{0,63}$/.test(id)), 'a question has no valid id');
  assert.equal(new Set(all).size, all.length, 'two questions share an id');
});

test('global-standard source registry: coverage, share and trusted passages', () => {
  assertRegistryCovers(report, ids);
  assertCheckedShare(report, ids.length, 0.95);
  assertTrustedEvidence(report, TRUSTED_HOSTS);
});

test('answers corrected against RCUK/ERC 2025 stay corrected', () => {
  const text = JSON.stringify(data);
  assert.ok(!text.includes('0 επινεφρίνη/αμιοδαρόνη'), 'hypothermia: amiodarone loading dose is given below 30°C');
  assert.ok(!text.includes('ή Διπλής Διαδοχικής Εξωτερικής Απινίδωσης'), 'refractory VF: DSED is not recommended routinely');
  assert.ok(!text.includes('βραχιόνιο/δεξιό καρωτιδικό'), 'transcutaneous pacing: confirm capture at a central (femoral) pulse, not the carotid');
});
