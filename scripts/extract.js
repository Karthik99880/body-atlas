import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractReport } from '../src/extract/index.js';
import { privateFolder } from './private-folder.js';

const args = process.argv.slice(2);
const checked = args.includes('--checked');
const [file, name] = args.filter((arg) => arg !== '--checked');

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!file) stop('Usage: npm run extract -- path/to/report.pdf "Name or initials" --checked');

const reader = fileURLToPath(new URL('pdf_text.py', import.meta.url));
const python = spawnSync(process.env.PYTHON || 'python', [reader, file], { encoding: 'utf8', maxBuffer: 2 ** 26 });
if (python.status !== 0) {
  stop(`The PDF could not be read. Python with pymupdf is needed (pip install pymupdf).\n${python.stderr || python.error}`);
}

const pages = JSON.parse(python.stdout);
const blank = pages.flatMap((text, i) => (text.trim() ? [] : [i + 1]));
if (blank.length === pages.length) stop('This PDF has no selectable text. Scanned reports are not supported yet.');

const { report, unreadable, pageCounts } = extractReport(pages);
if (name) report.patient.displayName = name;

console.log(`Found ${report.results.length} results`);
for (const { page, count } of pageCounts) console.log(`  Page ${page}: ${count} results`);
for (const page of blank) console.log(`Page ${page} has no selectable text, so nothing was read from it.`);
if (!report.patient.reportDate) console.log('No clear report date was found.');
if (unreadable.length) console.log('These lines were not used:');
for (const { page, text, reason } of unreadable) console.log(`  Page ${page}: ${text.trim()} (${reason})`);

if ((unreadable.length || blank.length) && !checked) {
  stop('\nNothing was saved. Compare the lines above with your report, then run this again with --checked at the end.');
}

mkdirSync(privateFolder, { recursive: true });
const target = join(privateFolder, 'report.json');
writeFileSync(target, JSON.stringify(report, null, 2));
console.log(`Saved ${target}`);
