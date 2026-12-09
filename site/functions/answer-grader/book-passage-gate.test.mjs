import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReviewedPassageIndex, reviewedPassages, digestText, rubricEvidenceText, bundledPassageIndex } from './book-passage-gate.mjs';
import { verifyArchivedPassages } from './verify-book-passages.mjs';

const input = { section:'eoppep', questionId:'EOP-A-001' };
const rubric = { question:'Fixture question?', reference:'Fixture answer.' };
const book = { id:'fixture', title:'Example', year:2020, source_page:'https://example.test/book', archived_pages:50,
  archived_pdf_sha256:'a'.repeat(64), license_url:'https://creativecommons.org/licenses/by/4.0/',
  content_status:'FULL_PDF_ARCHIVED_SHA256_VERIFIED' };
const excerpt = 'Synthetic example text of sufficient length.';
const entry = { target:input, bookId:book.id, page:8, bookSha256:book.archived_pdf_sha256, excerpt,
  excerptSha256:await digestText(excerpt), rubricSha256:await digestText(rubricEvidenceText(rubric)),
  rightsEvidence:'https://example.test/rights', reviewEvidence:'https://example.test/review', decision:'approved-for-grading' };

test('approved reviewed excerpt is selected only for its exact rubric', async () => {
  const load = () => buildReviewedPassageIndex([entry, {...entry,decision:'pending'}],[book]);
  assert.equal((await reviewedPassages(input,rubric,load))[0].page,8);
  assert.deepEqual(await reviewedPassages(input,{...rubric,reference:'Updated rubric.'},load),[]);
  assert.deepEqual(await reviewedPassages({...input,questionId:'EOP-A-002'},rubric,load),[]);
});

test('fail closed when rights, page, or pinned text change', async () => {
  for (const bad of [{rightsEvidence:''},{page:51},{excerpt:'A different text that was not reviewed.'},{bookSha256:'b'.repeat(64)}]) {
    await assert.rejects(buildReviewedPassageIndex([{...entry,...bad}],[book]));
  }
  await assert.rejects(buildReviewedPassageIndex([entry],[{...book,license_url:'https://example.test/no-use'}]));
});

test('check text actually occurs on the declared archived page, including pending candidates', async () => {
  let calls = 0;
  await verifyArchivedPassages([entry,{...entry,decision:'pending'},{...entry,decision:'rejected'}],async record=>{
    calls++;
    assert.equal(record.page,8);
    return 'prefix\n'+excerpt.replace('example text','example\ntext')+'\nsuffix';
  });
  assert.equal(calls, 2);
  await assert.rejects(verifyArchivedPassages([entry],async()=> 'Different printed page.'));
});

test('the checked-in evidence catalog passes the same gate', async () => {
  assert.ok(await bundledPassageIndex() instanceof Map);
});

