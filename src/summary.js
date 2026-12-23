import { $, el } from './dom.js';
import { formatDate, printed, priorities, trend } from './results.js';
import { FLAG_LABELS } from './review.js';

const MOST = 14;

export const GENERAL_QUESTIONS = [
  'Could any of these results be linked to each other?',
  'Should my personal targets differ from the lab ranges?',
  'Could my medicines, supplements or recent illness have affected these results?',
  'Which tests should I repeat, and when?',
];

export function fillSummary({ patient, results }, notes) {
  const outside = priorities(results);
  const unclassified = results.filter((r) => r.flag === 'unclassified');
  const inside = results.length - outside.length - unclassified.length;
  const row = (r) => {
    const before = trend(r)?.at(-2);
    return el('tr', {}, ...[r.name, printed(r), r.range?.text ?? 'Not given', FLAG_LABELS[r.flag],
      before ? `${printed(before)} (${formatDate(before.date)})` : ''].map((text) => el('td', {}, text)));
  };
  const own = notes.split('\n').map((line) => line.trim()).filter(Boolean);
  const more = outside.length - MOST;
  $('summary').replaceChildren(
    el('h1', {}, 'Lab results to discuss'),
    el('p', {}, [patient.displayName, patient.reportDate && `Report dated ${formatDate(patient.reportDate)}`].filter(Boolean).join(', ')),
    el('p', {}, `${inside} in range, ${outside.length} outside, ${unclassified.length} unclassified, using the ranges printed by the lab.`),
    outside.length ? el('table', {},
      el('thead', {}, el('tr', {}, ...['Test', 'Result', 'Lab range', 'Flag', 'Previous'].map((text) => el('th', { scope: 'col' }, text)))),
      el('tbody', {}, ...outside.slice(0, MOST).map(row))) : '',
    more > 0 ? el('p', {}, `${more} more outside the range: ${outside.slice(MOST).map((r) => r.name).join(', ')}.`) : '',
    unclassified.length ? el('p', {}, `Not classified: ${unclassified.map((r) => `${r.name} (${printed(r)})`).join(', ')}.`) : '',
    own.length ? el('h2', {}, 'My questions and notes') : '',
    own.length ? el('ul', {}, ...own.map((text) => el('li', {}, text))) : '',
    el('h2', {}, 'Questions to ask'),
    el('ul', {}, ...GENERAL_QUESTIONS.map((text) => el('li', {}, text))),
    el('footer', {}, 'Made with Body Atlas from the patient\'s lab report. Not medical advice. Ordered by distance from the lab range, not by medical importance. Check values against the original report.'));
}
