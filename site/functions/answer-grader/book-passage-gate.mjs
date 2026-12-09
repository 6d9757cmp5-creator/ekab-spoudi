import catalog from '../../tools/anatomy-library/knowledge-base/full-books/catalog.json' with { type: 'json' };
import manifest from './book-passage-reviews.json' with { type: 'json' };

const sections = new Set(['saek', 'eoppep', 'eoppep_practical', 'old_written', 'mentor_oral', 'seminar', 'seminar_case']);
const sha256Format = /^[0-9a-f]{64}$/;
const encoder = new TextEncoder();
const https = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
};

export async function digestText(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function rubricKey({section, questionId, courseId, caseIndex, questionIndex}) {
  if (!sections.has(section)) return '';
  const id = questionId || (courseId ? courseId + ':' + (caseIndex ?? questionIndex ?? '') : '');
  return /^[A-Za-z0-9:_-]{1,70}$/.test(id) ? section + '/' + id : '';
}

export async function buildReviewedPassageIndex(records, books) {
  if (!Array.isArray(records) || !Array.isArray(books)) throw new TypeError('Invalid review catalog');
  const index = new Map();
  const byBook = new Map(books.map(book => [book.id, book]));
  for (const record of records) {
    if (record?.decision === 'pending' || record?.decision === 'rejected') continue;
    const book = byBook.get(record?.bookId);
    const key = record?.target && rubricKey(record.target);
    if (record?.decision !== 'approved-for-grading' || !book || !key ||
        !https(book.source_page) || book.license_url !== 'https://creativecommons.org/licenses/by/4.0/' ||
        book.content_status !== 'FULL_PDF_ARCHIVED_SHA256_VERIFIED' ||
        !sha256Format.test(record.bookSha256 || '') || record.bookSha256 !== book.archived_pdf_sha256 ||
        !Number.isInteger(record.page) || record.page < 1 || record.page > book.archived_pages ||
        !https(record.rightsEvidence) || !https(record.reviewEvidence) ||
        typeof record.excerpt !== 'string' || record.excerpt.trim().length < 30 || record.excerpt.length > 2000 ||
        !sha256Format.test(record.rubricSha256 || '') ||
        await digestText(record.excerpt) !== record.excerptSha256) {
      throw new Error('Invalid approved grading passage for ' + (key || 'unknown rubric'));
    }
    const group = index.get(key) || [];
    if (group.length >= 3 || group.some(item => item.excerptSha256 === record.excerptSha256)) {
      throw new Error('Duplicate or excessive grading passages for ' + key);
    }
    group.push({
      title: book.title, edition: book.year, page: record.page, source: book.source_page,
      excerpt: record.excerpt, excerptSha256: record.excerptSha256, rubricSha256: record.rubricSha256,
    });
    index.set(key, group);
  }
  return index;
}

let indexPromise;
export async function reviewedPassages(input, reference, load = () =>
  indexPromise ??= buildReviewedPassageIndex(manifest.records, catalog.books)) {
  const key = rubricKey(input);
  if (!key) return [];
  const matches = (await load()).get(key);
  if (!matches?.length) return [];
  // Review applies to the exact current question and grading criteria.
  const hash = await digestText(rubricEvidenceText(reference));
  return matches.filter(item => item.rubricSha256 === hash);
}

export function rubricEvidenceText(reference) {
  return JSON.stringify([reference.question, reference.reference, reference.criteria ?? null]);
}

export const bundledPassageIndex = () => buildReviewedPassageIndex(manifest.records, catalog.books);
