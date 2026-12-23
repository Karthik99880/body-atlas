import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { extractReport } from '../src/extract/index.js';
import { pdfText } from './pdf-text.js';
import { privateFolder } from './private-folder.js';

const args = process.argv.slice(2);
const checked = args.includes('--checked');
const givenDate = args.find((arg) => arg.startsWith('--date='))?.slice(7);
const [file, name] = args.filter((arg) => !arg.startsWith('--'));

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (givenDate && !/^\d{4}-\d\d-\d\d$/.test(givenDate)) stop('Write the date like --date=2026-11-02');
if (!file) stop('Usage: npm run extract -- path/to/report.pdf "Name or initials" --checked');

const pages = await pdfText(file).catch((error) => stop(`The PDF could not be read. ${error.message}`));
const blank = pages.flatMap((text, i) => (text.trim() ? [] : [i + 1]));
if (blank.length === pages.length) stop('This PDF has no selectable text. Open scans and photos in Body Atlas itself.');

const { report, unreadable, pageCounts, names, sources } = extractReport(pages);
if (names.length > 1) stop('Multiple patient names found. Separate the reports or check them in Body Atlas.');
if (sources.some((s) => s.clash)) stop('A printed flag disagrees with its range. Check the report in Body Atlas.');
if (givenDate && (!Number.isFinite(Date.parse(givenDate)) || new Date(givenDate).toISOString().slice(0, 10) !== givenDate)) {
  stop('Use a valid calendar date for --date.');
}
if (name) report.patient.displayName = name;

console.log(`Found ${report.results.length} results`);
for (const { page, count } of pageCounts) console.log(`  Page ${page}: ${count} results`);
for (const page of blank) console.log(`Page ${page} has no selectable text, so nothing was read from it.`);
if (givenDate) {
  for (const r of report.results) if (!r.date || r.date === report.patient.reportDate) r.date = givenDate;
  report.patient.reportDate = givenDate;
}
if (!report.patient.reportDate) stop('No clear report date was found. Run this again with --date=2026-11-02, using your report\'s date.');
if (unreadable.length) console.log('These lines were not used:');
for (const { page, text, reason } of unreadable) console.log(`  Page ${page}: ${text.replace(/\s+/g, ' ').trim()} (${reason})`);

if ((unreadable.length || blank.length) && !checked) {
  stop('\nNothing was saved. Compare the lines above with your report, then run this again with --checked at the end.');
}

mkdirSync(privateFolder, { recursive: true });
const target = join(privateFolder, 'report.json');
writeFileSync(target, JSON.stringify(report, null, 2));
console.log(`Saved ${target}`);
