import test from 'node:test';
import assert from 'node:assert/strict';
import report from './data/sample-report.json' with { type: 'json' };
import { validateReport } from './data/schema.js';
import { printed, priorities, questionFor, rangeMarker, search, storyOf, trend } from './results.js';

const byId = Object.fromEntries(report.results.map((r) => [r.id, r]));

test('sample report is valid', () => assert.deepEqual(validateReport(report), []));

test('values keep their printed form and sign', () => {
  assert.equal(printed(byId.pcv), '41.0 %');
  assert.equal(printed(byId.crp), '< 0.5 mg/L');
  assert.equal(printed(byId.hbsag), 'Non-reactive');
});

test('markers agree with every numeric flag', () => {
  for (const r of report.results) {
    const m = rangeMarker(r);
    if (!m) continue;
    for (const n of Object.values(m)) assert.ok(n >= 0 && n <= 100, `${r.id}: ${n}`);
    const actual = m.value < m.bandStart ? 'low' : m.value > m.bandEnd ? 'high' : 'normal';
    assert.equal(actual, r.flag, r.id);
  }
  assert.equal(rangeMarker(byId.urine_protein), null);
});

test('one-sided ranges work', () => {
  const m = rangeMarker({ value: 35, range: { low: 40, high: null } });
  assert.ok(m.value < m.bandStart && m.bandEnd === 100);
});

test('trends are in date order and need a previous reading', () => {
  assert.deepEqual(trend(byId.hb).map((p) => p.value), [12.4, 11.2]);
  assert.equal(trend(byId.rbc), null);
});

test('priorities contain exactly the results outside range', () => {
  assert.equal(priorities(report.results).length, 8);
});

test('questions quote the result and its change', () => {
  assert.match(questionFor(byId.hb), /11\.2 g\/dL \(lab range 13-17\), below.*12\.4 on 10 May 2026/);
  assert.match(questionFor(byId.smear), /no in-range or out-of-range flag/);
});

test('search uses names, aliases and filters', () => {
  assert.deepEqual(search(report.results, { query: 'ldl chol' }).map((r) => r.id), ['ldl', 'vldl']);
  assert.equal(search(report.results, { filter: 'outside' }).length, 8);
  const aliases = (r) => (r.id === 'hb' ? ['Hemoglobin'] : []);
  assert.deepEqual(search(report.results, { query: 'hemoglobin', aliases }).map((r) => r.id), ['hb']);
});

test('tour story counts every result and names the ones outside range', () => {
  const heart = report.results.filter((r) => r.system === 'heart');
  assert.equal(storyOf(heart), '4 results are inside the lab range. LDL cholesterol was 162 mg/dL, above the lab range.');
  assert.equal(storyOf([{ name: 'HBsAg', value: 'Reactive', flag: 'abnormal' }]), 'HBsAg was Reactive, marked abnormal by the lab.');
  assert.equal(storyOf([{ name: 'Smear', value: 'Seen', flag: 'unclassified' }]), '1 result is not classified.');
});

test('results with an inequality keep it and are never plotted as exact', () => {
  const r = { value: 5, valueText: '5', op: '<', unit: 'mg/L', range: { low: 0, high: 30 }, date: '2026-11-02', history: [{ date: '2026-05-10', value: 6, valueText: '6', op: '<' }] };
  assert.equal(rangeMarker(r), null);
  assert.deepEqual(trend(r).map((p) => p.op), ['<', '<']);
});
