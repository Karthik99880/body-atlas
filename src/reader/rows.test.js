import test from 'node:test';
import assert from 'node:assert/strict';
import { crossCheck, rowsOf, tidyUnit } from './rows.js';

const word = (text, left, right, top) => ({ text, left, right, top, bottom: top + 10 });

test('groups words into rows from left to right and marks column gaps', () => {
  const rows = rowsOf([word('13-17', 200, 230, 21), word('Haemo', 0, 30, 20), word('globin', 30, 60, 20),
    word('11.2', 100, 120, 22), word('MCV', 0, 20, 40), word('(calc)', 24, 50, 40)]);
  assert.deepEqual(rows.map((row) => row.text), ['Haemoglobin\t11.2\t13-17', 'MCV (calc)']);
});

test('repairs units misread from a picture but never touches a value', () => {
  const fixed = { 'x10°6/pL': 'x10^6/µL', 'x1073/uL': 'x10^3/µL', 'x103/uL.': 'x10^3/µL', 'plu/mL': 'µIU/mL', 'mg/dL.': 'mg/dL', Yo: '%', 'x1076/puL': 'x10^6/µL' };
  for (const [from, to] of Object.entries(fixed)) assert.equal(tidyUnit(from), to);
  for (const same of ['10^9/L', 'x10^9/L', '10^3/µL', '10^12/L', 'pg/dL', 'U/L', 'µIU/mL', 'uU/mL', '1073', '103', '11.2', '3.8-48', 'pg/mL', 'pg', 'Lymphocytes']) assert.equal(tidyUnit(same), same);
});

test('a second look restores a lost decimal point and marks every disagreement', () => {
  const first = [word('41', 100, 120, 20), word('3.8-48', 200, 240, 20), word('78', 100, 120, 50), word('90', 100, 120, 80)];
  const second = [word('4.1', 101, 121, 20), word('3.8-4.8', 200, 241, 20), word('73', 100, 120, 50), word('90', 100, 120, 80)];
  assert.deepEqual(crossCheck(first, second).map((w) => [w.text, w.confidence]), [['4.1', 0], ['3.8-4.8', 0], ['78', 0], ['90', undefined]]);
});
