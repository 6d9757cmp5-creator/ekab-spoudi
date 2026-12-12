import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Lesson-by-lesson source check of the global standard (theory T, protocol steps S, red flags R, quiz Q).
   Lessons enter the registry one at a time; each one must then be covered completely. */
const data = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
const reg = JSON.parse(readFileSync(new URL('../../docs/global-standard-lessons-source-check.json', import.meta.url), 'utf8'));
const lessons = new Map(data.levels.flatMap(l => l.lessons.map(x => [x.id, x])));
const STATUS = new Set(['checked', 'partial', 'corrected', 'reviewed']);
const TRUSTED = new Set(['openstax.org', 'www.msdmanuals.com', 'www.nice.org.uk', 'www.resus.org.uk', 'www.cdc.gov',
  'www.brit-thoracic.org.uk', 'medlineplus.gov', 'www.who.int', 'www.nhs.uk', 'www.erc.edu']);

function unitIds(l) {
  const p = l.protocol || {};
  return [...(l.theory || []).map((_, i) => 'T' + (i + 1)), ...(p.steps || []).map((_, i) => 'S' + (i + 1)),
    ...(p.redFlags || []).map((_, i) => 'R' + (i + 1)), ...(p.pharmacology || []).map((_, i) => 'P' + (i + 1)),
    ...(l.quiz || []).map((_, i) => 'Q' + (i + 1))];
}

test('every checked lesson is covered unit by unit, with trusted verbatim passages', () => {
  assert.ok(Object.keys(reg.lessons).length > 0);
  for (const [id, entry] of Object.entries(reg.lessons)) {
    const l = lessons.get(id); assert.ok(l, `${id} is not a lesson`);
    assert.deepEqual(entry.units.map(u => u.id), unitIds(l), `${id}: registry units must match the lesson exactly`);
    for (const u of entry.units) {
      assert.ok(STATUS.has(u.status), `${id}/${u.id}: unknown status`);
      if (u.status === 'checked' || u.status === 'partial') assert.ok(u.evidence.length || u.note, `${id}/${u.id}: no evidence`);
      if (u.status === 'reviewed' || u.status === 'corrected') assert.ok(u.evidence.length || u.note || u.status === 'reviewed', `${id}/${u.id}: say why`);
      for (const e of u.evidence) {
        assert.ok(TRUSTED.has(new URL(e.url).host), `${id}/${u.id}: untrusted host ${e.url}`);
        assert.ok(e.section && e.quote && e.quote.length >= 20, `${id}/${u.id}: passage missing`);
      }
    }
  }
});

test('corrections found by the lesson check stay corrected', () => {
  const t = JSON.stringify(data);
  for (const [bad, why] of [
    ['πνευμοθώρακα ή κύηση με εμβρυϊκή δυσχέρεια', 'L1-01: no routine O2 for pneumothorax without hypoxaemia (MSD), none for fetal distress (NICE NG229)'],
    ['διπλασιάζει τη θνητότητα στην κρανιοεγκεφαλική', 'L1-01: unsourced mortality claim'],
    ['MAP ~60–160 mmHg', 'L1-01: contradictory autoregulation range'],
    ['10–12 εμφυσήσεις/λεπτό', 'L1-01: RCUK 2025 states 10 per minute'],
    ['ή κυανιούχα: το παλμικό οξύμετρο δείχνει ψευδώς', 'L1-01: the oximeter error applies to CO, not cyanide'],
  ]) assert.ok(!t.includes(bad), why);
});
