import report from '#report';
import portrait from '#portrait';
import explanations from './content/explanations.json';
import narration from './content/narration.json';
import { SYSTEMS, validateReport } from './data/schema.js';
import {
  formatDate, isOutside, printed, priorities, questionFor, rangeMarker, search, storyOf, trend,
} from './results.js';
import { $, el, svg, titleOf } from './dom.js';
import { createStage } from './stage.js';

const FLAG_LABELS = {
  low: 'Below range',
  normal: 'In range',
  high: 'Above range',
  abnormal: 'Abnormal',
  unclassified: 'Unclassified',
};

const EXPLANATION_PARTS = [
  ['measures', 'What it measures'],
  ['suggests', 'What this result may suggest'],
  ['higher', 'Higher values'],
  ['lower', 'Lower values'],
  ['step', 'One practical step'],
  ['goal', 'Lab range and personal goals'],
  ['habits', 'Habits'],
  ['supplements', 'Supplement evidence'],
  ['risks', 'Risks and cautions'],
  ['clinician', 'When to speak to a clinician'],
];

let current = 'all';
let stage = null;

const resultsFor = (system) =>
  system === 'all' ? report.results : report.results.filter((r) => r.system === system);

function summarise(results) {
  const inside = results.filter((r) => r.flag === 'normal').length;
  const outside = results.filter(isOutside).length;
  const parts = [`${inside} in range`, `${outside} outside`];
  const unclassified = results.length - inside - outside;
  if (unclassified) parts.push(`${unclassified} unclassified`);
  return parts.join(', ');
}

function markerBar(r) {
  const marker = rangeMarker(r);
  if (!marker) return '';
  const band = el('span', { className: 'band' });
  band.style.left = `${marker.bandStart}%`;
  band.style.width = `${marker.bandEnd - marker.bandStart}%`;
  const pin = el('span', { className: 'pin' });
  pin.style.left = `${marker.value}%`;
  const bar = el('span', { className: 'marker' }, band, pin);
  bar.setAttribute('aria-hidden', 'true');
  return bar;
}

function trendChart(r) {
  const points = trend(r);
  if (!points) return '';
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const spread = Math.max(...values) - min || 1;
  const times = points.map((p) => Date.parse(p.date));
  const x = (i) => 8 + ((times[i] - times[0]) / (times.at(-1) - times[0] || 1)) * 184;
  const y = (i) => 40 - ((values[i] - min) / spread) * 32;
  const chart = svg('svg', { viewBox: '0 0 200 48', width: 200, height: 48, 'aria-hidden': 'true' },
    svg('polyline', { points: points.map((_, i) => `${x(i)},${y(i)}`).join(' ') }),
    ...points.map((_, i) => svg('circle', { cx: x(i), cy: y(i), r: 4 })));
  const readings = points.map((p) => el('li', {}, `${formatDate(p.date)}: ${printed({ ...p, unit: r.unit })}`));
  return el('div', { className: 'trend' }, el('h4', {}, 'Trend'), points.some((p) => p.op) ? '' : chart, el('ul', {}, ...readings));
}

function explanationOf(r) {
  const entry = explanations[r.testId ?? r.id];
  if (!entry) return [el('p', {}, 'No explanation has been added for this test yet.')];
  const parts = EXPLANATION_PARTS.flatMap(([key, heading]) => {
    const text = key === 'suggests' ? entry.suggests[r.flag] : entry[key];
    return text ? [el('h4', {}, heading), el('p', {}, text)] : [];
  });
  const sources = entry.sources.map(({ title, url }) =>
    el('li', {}, el('a', { href: url, target: '_blank', rel: 'noreferrer' }, title)));
  return [...parts, el('h4', {}, 'Sources'), el('ul', {}, ...sources)];
}

function resultRow(r) {
  const range = r.range?.text ? `Lab range ${r.range.text}` : 'No lab range given';
  const summary = el('summary', {},
    el('span', { className: 'name' }, r.name),
    el('span', { className: 'flag' }, FLAG_LABELS[r.flag]),
    el('strong', { className: 'value' }, printed(r)),
    markerBar(r),
    el('small', {}, `${range} · Page ${r.page}`));
  const details = el('details', {}, summary);
  details.addEventListener('toggle', () => {
    if (!details.open || details.children.length > 1) return;
    const linked = r.alsoAffects.map(titleOf).join(', ');
    details.append(el('div', { className: 'explain' },
      r.note ? el('p', {}, `Lab note: ${r.note}`) : '',
      linked ? el('p', {}, `Also linked to: ${linked}`) : '',
      trendChart(r),
      ...explanationOf(r)));
  });
  details.dataset.id = r.id;
  return el('li', { className: `result ${r.flag}` }, details);
}

function renderResults() {
  const options = {
    query: $('search').value,
    filter: $('filter').value,
    aliases: (r) => explanations[r.testId ?? r.id]?.aliases ?? [],
  };
  const all = resultsFor(current);
  const found = search(all, options);
  const linked = search(report.results.filter((r) => r.alsoAffects.includes(current)), options);
  $('report-summary').textContent =
    found.length === all.length ? summarise(all) : `Showing ${found.length} of ${all.length}`;
  $('results').replaceChildren(...found.map(resultRow));
  if (!found.length) $('results').append(el('li', { className: 'empty' }, 'No results match. Try another word or filter.'));
  $('linked').hidden = !linked.length;
  $('linked-results').replaceChildren(...linked.map(resultRow));
}

function renderDoctor() {
  const outside = priorities(report.results);
  const unclassified = report.results.filter((r) => r.flag === 'unclassified');
  $('report-summary').textContent = `${outside.length + unclassified.length} results to ask about`;
  $('doctor').replaceChildren(
    el('p', {}, 'Ordered by distance from the lab range. That is not the same as medical importance, so ask your doctor what matters most.'),
    el('ol', {}, ...[...outside, ...unclassified].map((r) => el('li', {}, questionFor(r)))),
    el('h3', {}, 'General questions'),
    el('ul', {},
      el('li', {}, 'Could any of these results be linked to each other?'),
      el('li', {}, 'Should my personal targets differ from the lab ranges?'),
      el('li', {}, 'Could my medicines, supplements or recent illness have affected these results?'),
      el('li', {}, 'Which tests should I repeat, and when?')));
}

const storyFor = (system) => {
  const own = SYSTEMS.includes(system) ? ` ${storyOf(resultsFor(system))}` : '';
  return `${narration[system] ?? ''}${own}`;
};

function openResult(id) {
  $('search').value = '';
  $('filter').value = 'all';
  renderResults();
  const details = document.querySelector(`#results details[data-id="${CSS.escape(id)}"]`);
  details.open = true;
  details.scrollIntoView({ block: 'start' });
  details.querySelector('summary').focus({ preventScroll: true });
}

const tagsFor = (system) => {
  const results = resultsFor(system);
  return [...priorities(results), ...results.filter((r) => !isOutside(r))].map((r) => ({
    title: r.name, value: printed(r), outside: isOutside(r), onclick: () => openResult(r.id),
  }));
};

function buildWelcome() {
  const outside = report.results.filter(isOutside).length;
  const inside = report.results.filter((r) => r.flag === 'normal').length;
  const counts = { 'In range': inside, 'Outside range': outside, Unclassified: report.results.length - inside - outside };
  for (const [label, count] of Object.entries(counts)) {
    $('counts').append(el('div', {}, el('dt', {}, label), el('dd', {}, String(count))));
  }
  $('intro').textContent = narration.intro;
}

function showSystem(system) {
  if (system !== current) {
    $('search').value = '';
    $('filter').value = 'all';
  }
  current = system;
  const doctor = system === 'doctor';
  $('report-title').textContent = titleOf(system);
  for (const id of ['controls', 'results', 'linked']) $(id).hidden = doctor;
  $('doctor').hidden = !doctor;
  if (doctor) renderDoctor();
  else renderResults();
  $('report').scrollTop = 0;
  $('story').hidden = !SYSTEMS.includes(system);
  $('story').textContent = storyFor(system);
  stage?.show(system);
  for (const button of $('systems').children) {
    button.setAttribute('aria-pressed', button.dataset.system === system);
  }
}

function buildMenu() {
  for (const system of ['all', ...SYSTEMS, 'doctor']) {
    const results = resultsFor(system);
    const outside = results.filter(isOutside).length;
    const count = `${results.length} ${results.length === 1 ? 'test' : 'tests'}`;
    const note = system === 'doctor' ? 'Priorities and questions' : outside ? `${count}, ${outside} outside` : count;
    const button = el('button', { type: 'button', onclick: () => showSystem(system) },
      el('span', {}, titleOf(system)), el('small', {}, note));
    button.dataset.system = system;
    $('systems').append(button);
  }
}

function buildCaseFile() {
  const { displayName, reportDate, pages } = report.patient;
  $('patient-name').textContent = displayName || 'My report';
  $('portrait').src = portrait;
  $('case-portrait').src = portrait;
  const details = { Name: displayName || 'Not given', 'Report date': reportDate ? formatDate(reportDate) : 'Not clear in the report', Pages: pages, Results: report.results.length };
  for (const [label, text] of Object.entries(details)) {
    $('case-details').append(el('dt', {}, label), el('dd', {}, String(text)));
  }
  $('case-file').onclick = () => $('case-dialog').showModal();
}

const errors = validateReport(report);
if (errors.length) {
  $('report-title').textContent = 'This report could not be loaded';
  $('controls').hidden = true;
  $('stage').hidden = true;
  $('results').replaceChildren(...errors.map((e) => el('li', {}, e)));
} else {
  buildMenu();
  buildCaseFile();
  $('search').oninput = renderResults;
  $('filter').onchange = renderResults;
  buildWelcome();
  showSystem('all');
  stage = createStage({ onSelect: showSystem, tagsFor, storyFor, tests: (system) => resultsFor(system).length });
}
