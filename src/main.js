import '@fontsource-variable/lexend';
import firstReport from '#report';
import portrait from '#portrait';
import explanations from './content/explanations.json';
import { doctorIn, headingIn, labelIn, questionIn, translated } from './content/languages.js';
import narration from './content/narration.json';
import { SYSTEMS, validateReport } from './data/schema.js';
import {
  formatDate, isOutside, printed, priorities, questionFor, rangeMarker, search, storyOf, trend,
} from './results.js';
import { createAskBox } from './ask-box.js';
import { $, el, svg, titleOf } from './dom.js';
import { createStage } from './stage.js';
import { extractReport } from './extract/index.js';
import { closeOcr, readFile } from './reader/index.js';
import { addReport, changesOf, openSaved, saved, viewOf } from './reports.js';
import { FLAG_LABELS, reviewReport } from './review.js';
import { fillSummary, GENERAL_QUESTIONS } from './summary.js';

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

let reports = [firstReport];
let report = firstReport;
let shownAt = 0;
let example = import.meta.env.MODE !== 'private';
let unsaved = false;
let current = 'all';
let stage = null;
let askBox = null;

const resultsFor = (system) =>
  system === 'all' ? report.results : report.results.filter((r) => r.system === system);

function summarise(results) {
  const inside = results.filter((r) => r.flag === 'normal').length;
  const parts = [`${inside} in range`];
  const unclassified = results.filter((r) => r.flag === 'unclassified').length;
  if (unclassified) parts.push(`${unclassified} unclassified`);
  return parts.join(', ');
}

function headline(first, second, tone = '') {
  $('report-title').replaceChildren(el('span', {}, first), ' ', el('span', { className: tone }, second));
}

function headlineFor(system) {
  $('report-title').lang = 'en';
  if (system === 'doctor') {
    const asking = report.results.filter((r) => r.flag !== 'normal').length;
    const words = doctorIn($('language').value);
    $('report-title').lang = words ? $('language').value : 'en';
    if (words) return headline(words.title, words.count(asking));
    return headline(titleOf(system), `${asking} ${asking === 1 ? 'result' : 'results'} to ask about`);
  }
  if (system === 'ask') return headline(titleOf(system), 'AI answers, in English');
  if (system === 'changes') return headline(titleOf(system), 'between your reports');
  const results = resultsFor(system);
  const outside = results.filter(isOutside).length;
  if (system === 'all') {
    return headline(`${outside} of ${results.length} results`, `${outside === 1 ? 'is' : 'are'} outside the lab range`, outside ? 'warn' : 'good');
  }
  if (!results.length) return headline(titleOf(system), 'not tested in this report');
  return outside ? headline(titleOf(system), `${outside} of ${results.length} outside the lab range`, 'warn')
    : headline(titleOf(system), 'nothing outside the lab range', 'good');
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
  const language = $('language').value;
  const parts = EXPLANATION_PARTS.flatMap(([key, heading]) => {
    const text = key === 'suggests' ? entry.suggests[r.flag] : entry[key];
    if (!text) return [];
    const own = translated(r.testId ?? r.id, key === 'suggests' ? `suggests.${r.flag}` : key, text, language);
    const lang = own ? language : 'en';
    const both = own && ['risks', 'clinician'].includes(key) ? el('p', { lang: 'en', className: 'english' }, text) : '';
    return [el('h4', { lang }, own ? headingIn(language, key) : heading), el('p', { lang }, own ?? text), both];
  });
  if (parts.some((part) => part.lang === language) && language !== 'en') parts.unshift(el('p', { lang: language, className: 'unsure' }, labelIn(language)));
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
  $('results').replaceChildren(...[...found.filter(isOutside), ...found.filter((r) => !isOutside(r))].map(resultRow));
  if (!found.length) $('results').append(el('li', { className: 'empty' }, 'No results match. Try another word or filter.'));
  $('linked').hidden = !linked.length;
  $('linked-results').replaceChildren(...linked.map(resultRow));
}

function renderDoctor() {
  const outside = priorities(report.results);
  const unclassified = report.results.filter((r) => r.flag === 'unclassified');
  $('report-summary').textContent = '';
  const language = $('language').value;
  const words = doctorIn(language);
  const lang = words ? language : 'en';
  const question = (english, own) => el('li', { lang }, own ?? english);
  $('doctor-list').replaceChildren(
    words ? el('p', { lang, className: 'unsure' }, labelIn(language)) : '',
    el('p', { lang }, words?.order ?? 'Ordered by distance from the lab range. That is not the same as medical importance, so ask your doctor what matters most.'),
    el('ol', {}, ...[...outside, ...unclassified].map((r) => question(questionFor(r), questionIn(language, r)))),
    el('h3', { lang }, words?.heading ?? 'General questions'),
    el('ul', {}, ...GENERAL_QUESTIONS.map((text, i) => question(text, words?.general[i]))));
  $('print').lang = lang;
  $('print').textContent = words?.print ?? 'Print or save as PDF';
  $('notes-label').lang = lang;
  $('notes-label').textContent = words?.notes ?? 'Your own questions or notes, one per line';
}

const CHANGE_GROUPS = [
  ['left', 'Now outside the lab range'],
  ['returned', 'Now back in range'],
  ['outside', 'Outside the range both times'],
  ['other', 'Other changes'],
  ['units', 'Not compared, because the units differ'],
  ['unmatched', 'No earlier reading to compare'],
];

function renderChanges() {
  const groups = changesOf(reports, shownAt);
  const compared = groups.left.length + groups.returned.length + groups.outside.length + groups.other.length;
  const first = shownAt === 0;
  if (first) groups.unmatched = [];
  groups.unmatched.sort((a, b) => isOutside(b.now) - isOutside(a.now));
  $('report-summary').textContent = first ? 'This is your earliest report. Move the date slider to a later one to compare.'
    : `${compared} changed or still outside · ${groups.unmatched.length} without an earlier reading · ${groups.units.length} with different units`;
  const row = ({ now, before }) => el('li', { className: now.flag },
    el('button', { type: 'button', onclick: () => { showSystem(now.system); openResult(now.id); } },
      el('strong', {}, now.name),
      el('span', {}, `Selected: ${printed(now)} on ${formatDate(now.date)}`),
      el('small', { className: 'flag' }, FLAG_LABELS[now.flag]),
      before ? el('small', {}, `Earlier: ${printed(before)} on ${formatDate(before.date)}`) : ''));
  $('changes').replaceChildren(
    ...CHANGE_GROUPS.flatMap(([key, title]) => (groups[key].length ? [el('h3', {}, title), el('ul', {}, ...groups[key].map(row))] : [])),
    compared ? el('p', {}, 'Labs can use different methods and ranges, so a small change may not mean anything. Ask your doctor about it.') : '');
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

function buildWelcome() {
  $('made-up').hidden = !example;
  if (import.meta.env.MODE === 'medgemma') $('made-up').textContent = 'This example is made up. Open your own PDF, scan or photo to see your results. Pictures are only sent to MedGemma if you agree.';
  $('intro').textContent = narration.intro;
}

function showSystem(system) {
  if (system !== current) {
    $('search').value = '';
    $('filter').value = 'all';
  }
  current = system;
  const doctor = system === 'doctor';
  const changes = system === 'changes';
  const asking = system === 'ask';
  headlineFor(system);
  $('welcome').hidden = system !== 'all';
  $('search').parentElement.hidden = system !== 'all';
  $('filter').parentElement.hidden = doctor;
  $('controls').hidden = changes || asking;
  for (const id of ['results', 'linked']) $(id).hidden = doctor || changes || asking;
  $('ask').hidden = !asking;
  $('doctor').hidden = !doctor;
  $('changes').hidden = !changes;
  if (doctor) renderDoctor();
  else if (changes) renderChanges();
  else if (asking) {
    $('report-summary').textContent = '';
    $('ask-example').hidden = !example;
    askBox.wake();
  }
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
  $('systems').replaceChildren();
  for (const system of ['all', ...(askBox ? ['ask'] : []), ...SYSTEMS, ...(reports.length > 1 ? ['changes'] : []), 'doctor']) {
    const results = resultsFor(system);
    if (system === 'other' && !results.length) continue;
    const outside = results.filter(isOutside).length;
    const note = ['ask', 'doctor', 'changes'].includes(system) ? '' : outside ? `${outside} outside` : `${results.length} ${results.length === 1 ? 'test' : 'tests'}`;
    const button = el('button', { type: 'button', onclick: () => showSystem(system) },
      el('span', {}, titleOf(system)), el('small', {}, note));
    button.dataset.system = system;
    button.className = outside && !['ask', 'doctor'].includes(system) ? 'outside' : '';
    $('systems').append(button);
  }
}

function buildCaseFile() {
  const { displayName, reportDate, pages } = report.patient;
  $('patient-name').textContent = displayName || 'My report';
  $('portrait').src = portrait;
  $('case-portrait').src = portrait;
  const details = { Name: displayName || 'Not given', 'Report date': reportDate ? formatDate(reportDate) : 'Not clear in the report', Pages: pages, Results: report.results.length };
  $('case-details').replaceChildren(...Object.entries(details).flatMap(([label, text]) => [el('dt', {}, label), el('dd', {}, String(text))]));
}

function buildTimeline(index) {
  $('timeline').hidden = reports.length < 2;
  $('when').max = reports.length - 1;
  $('when').value = index;
  const date = (i) => formatDate(reports[i].patient.reportDate);
  if (reports.length < 2) return;
  $('when-date').textContent = date(index);
  $('when').setAttribute('aria-valuetext', date(index));
  $('when-first').textContent = date(0);
  $('when-last').textContent = date(reports.length - 1);
}

function showReport(index) {
  shownAt = index;
  report = viewOf(reports, index);
  $('notes').value = report.notes ?? '';
  buildMenu();
  buildCaseFile();
  buildTimeline(index);
  buildWelcome();
  askBox?.reset();
  $('save').hidden = example;
  showSystem(current === 'changes' && reports.length < 2 ? 'all' : current);
}

function say(title, text, canContinue = false, yes = 'Add it anyway', no = 'Leave it out') {
  $('message-title').textContent = title;
  $('message-text').textContent = text;
  $('message-yes').hidden = !canContinue;
  $('message-yes').textContent = yes;
  $('message-no').textContent = canContinue ? no : 'Close';
  const dialog = $('message');
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((done) => { dialog.onclose = () => done(dialog.returnValue === 'yes'); });
}

const askFirst = () => say('Read this with MedGemma?',
  'This page is a picture. MedGemma usually reads pictures more accurately, but the whole page, including any name on it, is sent to the Body Atlas server. It isn\'t saved there. You will check every result before it is added.',
  true, 'Send and read', 'Read on this device only');

async function readOne(file) {
  let stopped = false;
  $('busy-text').textContent = `Opening ${file.name}`;
  $('busy-bar').value = 0;
  $('busy').showModal();
  const stop = new Promise((done) => {
    $('busy-stop').onclick = $('busy').oncancel = () => { stopped = true; done(null); };
  });
  const work = readFile(file, (text, part) => {
    if (stopped) throw new Error('stopped');
    $('busy-text').textContent = text;
    $('busy-bar').value = part;
  }, askFirst);
  work.catch(() => {});
  try {
    return await Promise.race([work, stop]);
  } finally {
    $('busy').close();
    if (stopped) await closeOcr();
  }
}

async function openFile(file) {
  if (/\.json$/i.test(file.name)) return openSaved(await file.text());
  const sheets = await readOne(file);
  if (!sheets) return [];
  const read = extractReport(sheets.map((sheet) => sheet.rows.map((row) => row.text).join('\n')),
    { others: (sheet, line) => Boolean(sheets[sheet].rows[line]?.model) });
  if (!read.report.results.length && !read.unreadable.some((item) => item.likely)) {
    throw new Error(sheets.find((sheet) => sheet.notice)?.notice ?? 'No lab results that Body Atlas knows were found in it.');
  }
  if (read.names.length > 1 && !(await say('Is this all one person?', `${file.name} has more than one name in it: ${read.names.join(', ')}. Only add it if they are the same person.`, true))) return [];
  const checked = await reviewReport({ name: file.name, sheets, ...read });
  return checked ? [checked] : [];
}

async function openAll(files) {
  let shown = null;
  for (const file of files) {
    try {
      const found = await openFile(file);
      if (!found.length) continue;
      const nameIn = (list) => list.map((r) => r.patient.displayName?.trim()).find(Boolean) || '';
      const known = nameIn(reports);
      const name = nameIn(found);
      const sure = example || (known && known.toLowerCase() === name.toLowerCase());
      if (!sure && !(await say('Is this the same person?', `The open reports are for ${known || 'someone with no name given'}. This one is for ${name || 'someone with no name given'}.`, true))) continue;
      for (const added of found) {
        reports = addReport(example ? [] : reports, added);
        example = false;
        shown = added.patient.reportDate;
        unsaved ||= !/\.json$/i.test(file.name);
      }
    } catch (error) {
      await say(`${file.name} couldn't be opened`, error instanceof SyntaxError ? 'It isn\'t a file saved by Body Atlas.' : error.message);
    }
  }
  await closeOcr();
  if (shown) {
    current = 'all';
    showReport(reports.findIndex((r) => r.patient.reportDate === shown));
  }
}

let queue = Promise.resolve();
const openFiles = (files) => { queue = queue.then(() => openAll(files)); };

function saveReports() {
  const url = URL.createObjectURL(new Blob([saved(reports)], { type: 'application/json' }));
  el('a', { href: url, download: 'my-body-atlas-reports.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  unsaved = false;
}

function changeLanguage() {
  if (current === 'doctor') {
    headlineFor(current);
    return renderDoctor();
  }
  const open = [...document.querySelectorAll('#report .result details[open]')].map((details) => details.dataset.id);
  renderResults();
  for (const details of document.querySelectorAll('#report .result details')) details.open = open.includes(details.dataset.id);
  const first = document.querySelector('#report .result details[open]') ?? document.querySelector('#results details');
  if (!first) return;
  first.addEventListener('toggle', () => first.querySelector('.explain [lang]')?.scrollIntoView({ block: 'center' }), { once: true });
  first.open = true;
}

function listen() {
  $('language').onchange = changeLanguage;
  $('search').oninput = renderResults;
  $('filter').onchange = renderResults;
  $('case-file').onclick = () => $('case-dialog').showModal();
  $('open').onclick = () => $('file').click();
  $('file').onchange = () => { const files = [...$('file').files]; $('file').value = ''; openFiles(files); };
  $('save').onclick = saveReports;
  $('when').oninput = () => showReport(Number($('when').value));
  $('notes').oninput = () => {
    reports[shownAt] = { ...reports[shownAt], notes: $('notes').value };
    report.notes = $('notes').value;
    unsaved = !example;
  };
  $('print').onclick = () => print();
  addEventListener('beforeprint', () => fillSummary(report, $('notes').value));
  addEventListener('beforeunload', (event) => { if (unsaved) event.preventDefault(); });
  const hasFiles = (event) => event.dataTransfer?.types.includes('Files');
  addEventListener('dragover', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    $('drop').hidden = Boolean(document.querySelector('dialog[open]'));
  });
  addEventListener('dragleave', (event) => { if (!event.relatedTarget) $('drop').hidden = true; });
  addEventListener('drop', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    $('drop').hidden = true;
    if (!document.querySelector('dialog[open]')) openFiles([...event.dataTransfer.files]);
  });
}

const errors = validateReport(firstReport);
if (errors.length) {
  $('report-title').textContent = 'This report could not be loaded';
  $('controls').hidden = true;
  $('stage').hidden = true;
  $('results').replaceChildren(...errors.map((e) => el('li', {}, e)));
} else {
  listen();
  if (import.meta.env.MODE === 'medgemma') askBox = createAskBox({
    reportNow: () => report,
    confirm: say,
    addNote: (question) => {
      $('notes').value = [$('notes').value.trimEnd(), question].filter(Boolean).join('\n');
      $('notes').oninput();
    },
  });
  showReport(0);
  stage = createStage({
    onSelect: showSystem, storyFor,
    tests: (system) => resultsFor(system).length, outside: (system) => resultsFor(system).some(isOutside),
  });
}
