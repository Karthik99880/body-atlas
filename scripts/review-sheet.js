import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { problemsIn } from '../src/content/languages.js';
import { flatten, LANGUAGES } from './translate.js';

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const read = (name) => (existsSync(path(name)) ? JSON.parse(readFileSync(path(name), 'utf8')) : {});
const english = read('src/content/explanations.json');
const SAFETY = /urgent|emergency|prompt|same day|danger|critical|severe|medicine|dose|supplement|pregnan/i;
const cell = (text) => `"${String(text).replaceAll('"', '""')}"`;

for (const [language, settings] of Object.entries(LANGUAGES)) {
  const drafts = read(`translations/${language}.json`);
  const rows = Object.entries(drafts).flatMap(([id, draft]) => {
    const source = flatten(english[id]);
    const problems = new Map(problemsIn(source, draft, language));
    return Object.keys(source).map((key) => {
      const problem = problems.get(key) ?? '';
      return [SAFETY.test(source[key]) ? 'Check first' : '', id, key, source[key], draft[key], '', '', problem];
    });
  }).sort((a, b) => b[0].localeCompare(a[0]));
  const header = ['Priority', 'Test', 'Part', 'English', `${settings.name} draft`, 'Correct? (yes/no)', 'Your correction', 'Automatic warning'];
  writeFileSync(path(`translations/review-${language}.csv`), `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}`);
  console.log(`${settings.name}: ${Object.keys(drafts).length} tests, ${rows.length} sentences, ${rows.filter((row) => row[0]).length} to check first, ${rows.filter((row) => row[7]).length} with warnings`);
}
