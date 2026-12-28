import test from 'node:test';
import assert from 'node:assert/strict';
import { amend, extractReport, readLine } from './index.js';
import { pdfText } from '../../scripts/pdf-text.js';
import explanations from '../content/explanations.json' with { type: 'json' };
import sampleReport from '../data/sample-report.json' with { type: 'json' };
import { FLAGS, validateExplanations, validateReport } from '../data/schema.js';

const pages = [
  `Report Date: 2026-01-02
Page 1 of 2
Results on page: 4
Total results: 5
CBC
Haemoglobin | 11.0 | g/dL | 13-17 | L | Previous: 2025-03-02 12.0
PCV 41.0 % 40-50 N
CRP <0.50 mg/L 0-6 Normal
Peripheral smear: No abnormal cells seen
?? unreadable result ??`,
  `Report Date: 2026-01-02
Page 2 of 2
Urine routine
Glucose | Nil | | Nil | Normal
Glucose | Nil | | Nil | Normal`
];

test('sample report explanations validate against every result and flag', () => {
  assert.equal(Object.keys(explanations).length, 93);
  assert.deepEqual(validateExplanations(explanations, sampleReport.results), []);
  for (const flag of FLAGS) {
    for (const entry of Object.values(explanations)) {
      assert.equal(typeof entry.suggests?.[flag], 'string');
      assert.ok(entry.suggests[flag].trim());
    }
  }
  for (const entry of Object.values(explanations)) assert.ok(entry.sources.length >= 1 && entry.sources.length <= 2);
});

test('extracts page results, history, narrative and removes duplicate urine readings', () => {
  const { report, unreadable, pageCounts } = extractReport(pages);
  assert.deepEqual(validateReport(report), []);
  assert.deepEqual(report.results.map((r) => r.id), ['hb', 'pcv', 'crp', 'smear', 'urine_glucose']);
  assert.equal(report.patient.reportDate, '2026-01-02');
  assert.equal(report.patient.pages, 2);
  const hb = report.results.find((r) => r.id === 'hb');
  assert.equal(hb.history[0].valueText, '12.0');
  assert.equal(hb.history[0].value, 12);
  assert.equal(hb.history[0].date, '2025-03-02');
  const pcv = report.results.find((r) => r.id === 'pcv');
  assert.equal(pcv.valueText, '41.0');
  assert.equal(pcv.unit, '%');
  assert.equal(pcv.range.text, '40-50');
  assert.equal(pcv.flag, 'normal');
  assert.equal(pcv.page, 1);
  const crp = report.results.find((r) => r.id === 'crp');
  assert.equal(crp.op, '<');
  assert.equal(crp.valueText, '0.50');
  assert.equal(crp.unit, 'mg/L');
  assert.equal(crp.range.text, '0-6');
  assert.equal(report.results.find((r) => r.id === 'smear').value, 'No abnormal cells seen');
  assert.equal(report.results.filter((r) => r.id === 'urine_glucose').length, 1);
  assert.equal(unreadable.length, 1);
  assert.equal(unreadable[0].page, 1);
  assert.equal(unreadable[0].text, '?? unreadable result ??');
  assert.ok(typeof unreadable[0].reason === 'string' && unreadable[0].reason.length > 0);
  assert.deepEqual(pageCounts, [{ page: 1, count: 4, expected: 4 }, { page: 2, count: 1, expected: null }]);
});

test('reports a page result count mismatch', () => {
  const { pageCounts, unreadable } = extractReport([`Page 1 of 1
Results on page: 2
CBC
PCV 41.0 % 40-50 N`]);
  assert.equal(pageCounts[0].count, 1);
  assert.equal(pageCounts[0].expected, 2);
  assert.ok(unreadable.some((item) => item.reason.includes('mismatch')));
});

test('reports a total result count mismatch', () => {
  const { unreadable } = extractReport([`Page 1 of 1
Total results: 2
CBC
PCV 41.0 % 40-50 N`]);
  assert.ok(unreadable.some((item) => item.reason.includes('mismatch')));
});

test('keeps same-name readings with different values as separate results', () => {
  const { report } = extractReport([`Page 1 of 1
Results on page: 2
Urine routine
Glucose | Nil | | Nil | Normal
Glucose | Trace | | Nil | Abnormal`]);
  assert.equal(report.results.length, 2);
  assert.notEqual(report.results[0].id, report.results[1].id);
  assert.deepEqual(report.results.map((r) => r.value), ['Nil', 'Trace']);
});

test('leaves an ambiguous glucose line unreadable without a urine section', () => {
  const original = 'Glucose 89 mg/dL';
  const { report, unreadable } = extractReport([`Page 1 of 1
${original}`]);
  assert.equal(report.results.length, 0);
  assert.ok(unreadable.some((item) => item.text === original));
});

test('keeps blood and urine protein and glucose routed by panel', () => {
  const { report } = extractReport([`Page 1 of 1
Diabetes
Fasting plasma glucose 89 mg/dL 70-99 Normal
Liver
Total protein 7.0 g/dL 6.0-8.3 Normal
Urine routine
Glucose | Trace | | Nil | Abnormal
Protein | 1+ | | Negative | Abnormal`]);
  assert.deepEqual(report.results.map(({ id, panel, value }) => [id, panel, value]), [
    ['fbs', 'Diabetes', 89], ['tprotein', 'Liver', 7],
    ['urine_glucose', 'Urine routine', 'Trace'], ['urine_protein', 'Urine routine', '1+'],
  ]);
});

test('marks explicitly blank readings unreadable', () => {
  const line = 'Haemoglobin | | g/dL | 13-17 | L';
  const { report, unreadable } = extractReport([`Page 1 of 1
CBC
${line}`]);
  assert.equal(report.results.length, 0);
  assert.ok(unreadable.some((item) => item.text === line));
});

test('preserves less-than history and trailing zeros', () => {
  const { report } = extractReport([`Page 1 of 1
CBC
CRP <0.50 mg/L 0-6 Normal Previous: 2025-03-02 <0.40`]);
  const crp = report.results[0];
  assert.equal(crp.op, '<');
  assert.equal(crp.valueText, '0.50');
  assert.equal(crp.history[0].op, '<');
  assert.equal(crp.history[0].valueText, '0.40');
});

test('marks a page marker mismatch unreadable', () => {
  const { unreadable } = extractReport([`Page 2 of 1
CBC
PCV 41 % 40-50 Normal`]);
  assert.ok(unreadable.some((item) => item.text === 'Page 2 of 1' && item.reason.includes('mismatch')));
});

test('compares with the printed range only when no flag is printed', () => {
  const { report, unreadable } = extractReport([`Report Date: 2026-01-02
CBC
Haemoglobin 11.0 g/dL 13-17
PCV 41.0 % 40-50
CRP <0.50 mg/L 0-6
Platelet count 500 10^3/µL 150-450 Normal
Lipid
LDL cholesterol 100 mg/dL <100
HDL cholesterol <50 mg/dL >40
Triglycerides 90 mg/dL
Urine routine
Protein | Nil | | Nil
Glucose | Trace | | Nil
Colour Pale yellow Normal`]);
  assert.deepEqual(unreadable, []);
  assert.deepEqual(Object.fromEntries(report.results.map((r) => [r.id, r.flag])), {
    hb: 'low', pcv: 'normal', crp: 'normal', plt: 'normal', ldl: 'high', hdl: 'unclassified',
    tg: 'unclassified', urine_protein: 'normal', urine_glucose: 'unclassified', urine_colour: 'normal',
  });
  assert.equal(report.results.at(-1).value, 'Pale yellow');
});

test('reads month-name and day-first dates and an unlabelled previous result', () => {
  const read = (date) => extractReport([`Report Date: ${date}
Diabetes
Fasting plasma glucose 148 mg/dL 70-99 H 10-May-2026 161
HbA1c 5.3 % 4.0-5.6 ${date} Normal`]);
  for (const [printed, iso] of [['14-Nov-2026', '2026-11-14'], ['03/11/2026', '2026-11-03'], ['2026-11-02', '2026-11-02']]) {
    const { report, unreadable } = read(printed);
    assert.deepEqual(unreadable, []);
    assert.equal(report.patient.reportDate, iso);
    assert.deepEqual(report.results[0].history, [{ date: '2026-05-10', value: 161, valueText: '161', op: null }]);
    assert.equal(report.results[1].date, iso);
    assert.equal(report.results[1].flag, 'normal');
  }
  assert.equal(read('31-Feb-2026').report.patient.reportDate, null);
});

test('reads the made-up PDF rows in the right order', async () => {
  const read = async (name) => extractReport(await pdfText(`samples/${name}.pdf`));
  const clean = await read('1-clean-text');
  assert.equal(clean.report.results.length, 50);
  assert.equal(clean.unreadable.filter((item) => item.likely).length, 0);
  const { report: { patient, results }, sources } = await read('2-messy-text');
  assert.equal(patient.reportDate, '2026-11-14');
  assert.equal(patient.displayName, 'Sample Patient B');
  assert.equal(results.length, 21);
  assert.equal(sources.length, 21);
  assert.equal(results.find((r) => r.id === 'fbs').valueText, '148');
  assert.equal(results.find((r) => r.id === 'hba1c').history[0].valueText, '7.9');
});

test('no test name can mean two tests in the same part of a report', () => {
  const seen = new Map();
  for (const [id, { aliases }] of Object.entries(explanations)) {
    for (const alias of aliases) {
      const name = `${id.startsWith('urine_') ? 'urine' : 'blood'} ${alias.toLowerCase()}`;
      assert.ok(!seen.has(name) || seen.get(name) === id, `${name}: ${seen.get(name)} and ${id}`);
      seen.set(name, id);
    }
  }
});

test('reads other common lab layouts', () => {
  const read = (text, panel) => {
    const r = readLine(text, { panel });
    return r && [r.id, r.valueText, r.unit, r.range?.text ?? null, r.flag];
  };
  const cases = [
    ['Haemoglobin 13.2 13.0 - 17.0 g/dL', null, ['hb', '13.2', 'g/dL', '13.0 - 17.0', 'normal']],
    ['Haemoglobin\tL 11.2\tg/dL\t13-17', null, ['hb', '11.2', 'g/dL', '13-17', 'low']],
    ['Haemoglobin 11.2L g/dL 13-17', null, ['hb', '11.2', 'g/dL', '13-17', 'low']],
    ['HbA1c (HPLC)\t5.9\t%\t4.0-5.6\tH', null, ['hba1c', '5.9', '%', '4.0-5.6', 'high']],
    ['ESR 28 mm/hr 0-20', null, ['esr', '28', 'mm/hr', '0-20', 'high']],
    ['Ferritin 9 ng/mL 15-150', null, ['ferritin', '9', 'ng/mL', '15-150', 'low']],
    ['INR 1.0 0.8-1.2', null, ['inr', '1.0', null, '0.8-1.2', 'normal']],
    ['GGT 40 U/L Up to 40', null, ['ggt', '40', 'U/L', 'Up to 40', 'normal']],
    ['LDL cholesterol 100 mg/dL Desirable: <100', null, ['ldl', '100', 'mg/dL', 'Desirable: <100', 'high']],
    ['Appearance\tClear\tClear', 'Urine routine', ['urine_appearance', 'Clear', null, 'Clear', 'normal']],
    ['Blood Nil Nil', 'Urine routine', ['urine_blood', 'Nil', null, 'Nil', 'normal']],
    ['Neutrophils 4.2 10^3/µL 2-7', null, null],
    ['Bilirubin (Direct) 0.2 mg/dL 0-0.3', null, ['dbil', '0.2', 'mg/dL', '0-0.3', 'normal']],
  ];
  for (const [text, panel, expected] of cases) assert.deepEqual(read(text, panel), expected, text);
});

test('works out the flag again when a value or range is corrected', () => {
  const result = readLine('Haemoglobin 112 g/dL 13-17 H');
  assert.equal(result.flag, 'high');
  const fields = { valueText: '11.2', unit: 'g/dL', range: '13-17' };
  assert.deepEqual([amend(result, fields).value, amend(result, fields).flag], [11.2, 'low']);
  assert.equal(amend(result, { ...fields, valueText: '1l.2' }), null);
  assert.equal(amend(result, { ...fields, range: '17-13' }), null);
});

test('limits, contradicting flags and mixed names are never glossed over', () => {
  const flag = (text) => readLine(text).flag;
  assert.equal(flag('CRP <=5 mg/L <5'), 'unclassified');
  assert.equal(flag('CRP <5 mg/L <5'), 'normal');
  assert.equal(flag('CRP >5 mg/L 0-5'), 'high');
  assert.equal(flag('HDL cholesterol >40 mg/dL >40'), 'normal');
  const { sources, names } = extractReport(['Patient: Alice\nHaemoglobin 9.8 g/dL 12-15 N', 'Patient: Bob\nMCV 90 fL 83-101 N']);
  assert.deepEqual(sources.map((s) => s.clash), ['low', null]);
  assert.deepEqual(names, ['Alice', 'Bob']);
  assert.equal(extractReport(['HBsAg Reactive ??']).unreadable[0].likely, true);
});

test('separates likely missed results from other text', () => {
  const { unreadable } = extractReport(['12 Example Road\nHaemoglobin ?? 11 g/dL\nLipoprotein(a) 22 mg/dL 0-30\nThank you']);
  assert.deepEqual(unreadable.map((item) => item.likely), [false, true, true, false]);
});

test('tests it doesn\'t know are kept only when asked, and unclear names never are', () => {
  const page = ['Report Date: 2026-12-05', 'Urine routine', 'Cardiac markers', 'Lipoprotein (a)\t42\tmg/dL\t< 30', 'ANA Screen\tNegative\t\tNegative',
    'Calprotectin\t61\tug/g stool\t< 50', 'Glucose\t99\tmg/dL\t70-100', 'HbA1c\t7.4\t%\t4.0-5.6'].join('\n');
  assert.deepEqual(extractReport([page]).report.results.map((r) => r.id), ['urine_glucose']);
  const { report, unreadable } = extractReport([page], { others: () => true });
  assert.deepEqual(report.results.map((r) => [r.id, r.system, r.unit, r.flag]), [
    ['other-lipoprotein-a', 'other', 'mg/dL', 'high'], ['other-ana-screen', 'other', null, 'normal'],
    ['other-calprotectin', 'other', 'ug/g stool', 'high'], ['hba1c', 'pancreas', '%', 'high']]);
  assert.deepEqual(unreadable.map((u) => u.text), ['Glucose\t99\tmg/dL\t70-100']);
});
