import { readFileSync } from 'node:fs';
import * as pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';
import { pdfWords, rowsOf } from '../src/reader/rows.js';

globalThis.pdfjsWorker = pdfWorker;

export async function pdfText(file) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.min.mjs');
  const task = getDocument({ data: new Uint8Array(readFileSync(file)), verbosity: 0 });
  const pdf = await task.promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    pages.push(rowsOf(await pdfWords(page, page.getViewport({ scale: 1 }))).map((row) => row.text).join('\n'));
  }
  await task.destroy();
  return pages;
}
