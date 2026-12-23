import report from './data/sample-report.json';
import { SYSTEMS, validateReport } from './data/schema.js';

const FLAG_LABELS = {
  low: 'Below range',
  normal: 'In range',
  high: 'Above range',
  abnormal: 'Abnormal',
  unclassified: 'Unclassified',
};

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const titleOf = (system) => {
  const text = system.replace('-', ' ');
  return text[0].toUpperCase() + text.slice(1);
};

const resultsFor = (system) =>
  system === 'all' ? report.results : report.results.filter((r) => r.system === system);

const isOutside = (r) => ['low', 'high', 'abnormal'].includes(r.flag);

function summarise(results) {
  const inside = results.filter((r) => r.flag === 'normal').length;
  const outside = results.filter(isOutside).length;
  const parts = [`${inside} in range`, `${outside} outside`];
  const unclassified = results.length - inside - outside;
  if (unclassified) parts.push(`${unclassified} unclassified`);
  return parts.join(', ');
}

function resultRow(r) {
  const value = [r.op, r.valueText ?? r.value, r.unit].filter((part) => part != null).join(' ');
  const range = r.range?.text ? `Lab range ${r.range.text}` : 'No lab range given';
  return el('li', { className: `result ${r.flag}` },
    el('span', { className: 'name' }, r.name),
    el('span', { className: 'flag' }, FLAG_LABELS[r.flag]),
    el('strong', { className: 'value' }, value),
    el('small', {}, `${range} · Page ${r.page}`));
}

function showSystem(system) {
  const results = resultsFor(system);
  $('report-title').textContent = system === 'all' ? 'All results' : titleOf(system);
  $('report-summary').textContent = summarise(results);
  $('results').replaceChildren(...results.map(resultRow));
  $('report').scrollTop = 0;
  for (const button of $('systems').children) {
    button.setAttribute('aria-pressed', button.dataset.system === system);
  }
}

function buildMenu() {
  for (const system of ['all', ...SYSTEMS]) {
    const results = resultsFor(system);
    const outside = results.filter(isOutside).length;
    const count = `${results.length} ${results.length === 1 ? 'test' : 'tests'}`;
    const button = el('button', { type: 'button', onclick: () => showSystem(system) },
      el('span', {}, system === 'all' ? 'All results' : titleOf(system)),
      el('small', {}, outside ? `${count}, ${outside} outside` : count));
    button.dataset.system = system;
    $('systems').append(button);
  }
}

function buildCaseFile() {
  const { displayName, reportDate, pages } = report.patient;
  $('patient-name').textContent = displayName;
  const details = { Name: displayName, 'Report date': reportDate, Pages: pages, Results: report.results.length };
  for (const [label, text] of Object.entries(details)) {
    $('case-details').append(el('dt', {}, label), el('dd', {}, String(text)));
  }
  $('case-file').onclick = () => $('case-dialog').showModal();
}

const errors = validateReport(report);
if (errors.length) {
  $('report-title').textContent = 'This report could not be loaded';
  $('results').replaceChildren(...errors.map((e) => el('li', {}, e)));
} else {
  buildMenu();
  buildCaseFile();
  showSystem('all');
}
