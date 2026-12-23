import test from 'node:test';
import assert from 'node:assert/strict';
import { addReport, changesOf, openSaved, saved, viewOf } from './reports.js';

const result = (id, value, flag, more) => ({
  id, name: id, panel: 'x', system: 'blood', alsoAffects: [], value, valueText: String(value), op: null, unit: 'g/dL',
  range: null, flag, date: null, page: 1, history: [], note: null, ...more,
});
const report = (reportDate, ...results) => ({ patient: { displayName: 'A', reportDate, pages: 1 }, results });
const older = report('2026-01-10', result('hb', 13.5, 'normal'), result('iron', 40, 'low'), result('ferritin', 20, 'normal'));
const newer = report('2026-06-10', result('hb', 11.2, 'low'), result('iron', 80, 'normal'), result('ferritin', 20, 'normal', { unit: 'ng/mL' }));

test('orders reports and carries earlier readings into history', () => {
  const reports = addReport(addReport([], newer), older);
  assert.deepEqual(reports.map((r) => r.patient.reportDate), ['2026-01-10', '2026-06-10']);
  const [hb, , ferritin] = viewOf(reports, 1).results;
  assert.deepEqual(hb.history, [{ date: '2026-01-10', value: 13.5, valueText: '13.5', op: null }]);
  assert.deepEqual(ferritin.history, []);
  assert.deepEqual(viewOf(reports, 0).results[0].history, []);
});

test('compares with the latest reading before this one, whatever report it came in', () => {
  const late = report('2026-07-01', result('hb', 13, 'normal', { date: '2025-12-20' }));
  const groups = changesOf(addReport(addReport([], older), late), 1);
  assert.deepEqual([groups.returned.length, groups.unmatched.length], [0, 1]);
});

test('keeps a same-day correction that only changes the range', () => {
  const [joined] = addReport(addReport([], older), report('2026-01-10', result('hb', 13.5, 'low', { range: { low: 14, high: 17, text: '14-17' } })));
  assert.deepEqual(joined.results.filter((r) => r.name === 'hb').map((r) => r.flag), ['normal', 'low']);
});

test('groups changes and never compares different units', () => {
  const groups = changesOf(addReport(addReport([], older), newer), 1);
  assert.deepEqual(groups.left.map(({ now }) => now.id), ['hb']);
  assert.deepEqual(groups.returned.map(({ now }) => now.id), ['iron']);
  assert.deepEqual(groups.units.map(({ now }) => now.id), ['ferritin']);
});

test('joins two files from the same date without losing a different value', () => {
  const [joined, ...rest] = addReport([dated(older)], report('2026-01-10', result('hb', 13.5, 'normal'), result('iron', 45, 'low')));
  assert.equal(rest.length, 0);
  assert.deepEqual(joined.results.map((r) => [r.id, r.value]), [['hb', 13.5], ['iron', 40], ['ferritin', 20], ['iron-2', 45]]);
  function dated(r) { return addReport([], r)[0]; }
});

test('saved files open again and damaged ones are refused', () => {
  const reports = addReport(addReport([], older), newer);
  assert.deepEqual(openSaved(saved(reports)), reports);
  assert.throws(() => openSaved('{"bodyAtlas":1,"reports":[]}'));
  assert.throws(() => openSaved('{"hello":1}'));
  assert.throws(() => openSaved(saved([{ ...older, results: [{ ...older.results[0], flag: 'odd' }] }])));
});
