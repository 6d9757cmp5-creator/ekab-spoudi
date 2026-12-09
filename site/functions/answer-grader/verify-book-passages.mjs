import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import reviews from './book-passage-reviews.json' with { type: 'json' };
import archive from '../../tools/anatomy-library/knowledge-base/full-books/archive-manifest.json' with { type: 'json' };
import { bundledPassageIndex } from './book-passage-gate.mjs';

const root = new URL('../../tools/anatomy-library/knowledge-base/full-books/complete/', import.meta.url);
// pdftotext from a fixed install location (Ubuntu runner, Git for Windows), never looked up through PATH.
const PDFTOTEXT = ['/usr/bin/pdftotext', 'C:/Program Files/Git/ucrt64/bin/pdftotext.exe'].find(path => existsSync(path));
const sha256 = value => createHash('sha256').update(value).digest('hex');
const normalize = value => value.normalize('NFKC').replace(/\s+/gu, ' ').trim();

export async function verifyArchivedPassages(records, readPage) {
  for (const record of records) {
    if (!['approved-for-grading', 'pending'].includes(record.decision)) continue;
    if (typeof record.excerpt !== 'string' || record.excerpt.trim().length < 30 ||
        !Number.isInteger(record.page) || record.page < 1 ||
        sha256(record.excerpt) !== record.excerptSha256) throw new Error('Invalid pinned passage');
    const page = await readPage(record);
    if (!normalize(page).includes(normalize(record.excerpt))) {
      throw new Error('Excerpt does not occur on the declared page: ' + record.bookId + '/' + record.page);
    }
  }
}

async function archivedPdf(record) {
  const book = archive.books.find(book => book.id === record.bookId &&
    book.original_pdf_sha256 === record.bookSha256 && book.archival_status === 'full-file-verified');
  if (!book || !/^[a-z0-9-]+$/.test(book.id)) throw new Error('No matching archived edition');
  const chunks = [];
  for (const part of book.parts) {
    if (!/^part-\d{4}\.bin$/.test(part.file)) throw new Error('Invalid archive part');
    const data = await readFile(new URL(book.id + '/' + part.file, root));
    if (data.length !== part.size || sha256(data) !== part.sha256) throw new Error('Archive part failed verification');
    chunks.push(data);
  }
  const pdf = Buffer.concat(chunks);
  if (pdf.length !== book.original_pdf_bytes || sha256(pdf) !== record.bookSha256) {
    throw new Error('Archived PDF failed verification');
  }
  return pdf;
}

async function readArchivedPage(record) {
  const page = String(record.page);
  const pdf = await archivedPdf(record);
  if (!PDFTOTEXT) throw new Error('pdftotext not found in a fixed install location');
  const result = spawnSync(PDFTOTEXT, ['-f', page, '-l', page, '-enc', 'UTF-8', '-', '-'], {
    input: pdf, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 30000,
  });
  if (result.status !== 0 || result.error) throw new Error('Could not extract declared PDF page');
  return result.stdout;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const index = await bundledPassageIndex();
  await verifyArchivedPassages(reviews.records, readArchivedPage);
  console.log('Verified archived passage candidates:', reviews.records.filter(r => r.decision === 'pending').length);
  console.log('Eligible for grading:', [...index.values()].flat().length);
}
