import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extractReport } from '../src/extract/index.js';

const [file, name] = process.argv.slice(2);
if (!file) {
  console.error('Usage: npm run extract -- path/to/report.pdf "Name or initials"');
  process.exit(1);
}

const reader = fileURLToPath(new URL('pdf_text.py', import.meta.url));
const pages = JSON.parse(execFileSync('python', [reader, file], { encoding: 'utf8', maxBuffer: 2 ** 26 }));
const blank = pages.flatMap((text, i) => (text.trim() ? [] : [i + 1]));
if (blank.length) console.warn(`No selectable text on page ${blank.join(', ')}. Scanned pages are not supported yet.`);
if (blank.length === pages.length) process.exit(1);

const { report, unreadable, pageCounts } = extractReport(pages);
if (name) report.patient.displayName = name;
const folder = new URL('../data/', import.meta.url);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('report.json', folder), JSON.stringify(report, null, 2));

console.log(`Saved ${report.results.length} results to data/report.json`);
for (const { page, count } of pageCounts) console.log(`  Page ${page}: ${count} results`);
if (!report.patient.reportDate) console.warn('No clear report date was found.');
if (unreadable.length) console.log('Lines to check by hand:');
for (const { page, text, reason } of unreadable) console.log(`  Page ${page}: ${text.trim()} (${reason})`);
