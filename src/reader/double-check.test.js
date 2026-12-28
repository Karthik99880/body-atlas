import assert from 'node:assert/strict';
import test from 'node:test';
import { clearEnough, doubleCheck } from './double-check.js';
import { evenLight } from './light.js';

const seen = (text, top) => ({ text, top, bottom: top + 10, cells: [{ left: 0, right: 10 }], confidence: 90 });
const page = [seen('CBC', 0), seen('Hemoglobin\t9.8\tg/dL\t12-15\tL', 20), seen('Platelets\t398\tx10^3/µL\t150-410', 40)];
const sure = (...lines) => doubleCheck(lines, page).filter((row) => row.confidence === 100 && row.cells.length).map((row) => row.text.split('\t')[0]);

test('rows both readers agree on keep their place in the picture', () => {
  const rows = doubleCheck(['CBC', 'Hemoglobin\t9.8\tg/dL\t12-15\tL', 'Platelets\t398\tx10^3/uL\t150-410\t'], page);
  assert.deepEqual(rows.filter((row) => row.confidence === 100 && row.cells.length).map((row) => row.top), [20, 40]);
});

test('a changed value, unit or range, or a missing range, is marked', () => {
  const platelets = 'Platelets\t398\tx10^3/µL\t150-410\t';
  assert.deepEqual(sure('Hemoglobin\t9.8\tg/dL\t12-15\tL', platelets), ['Hemoglobin', 'Platelets']);
  for (const wrong of ['9.0\tg/dL\t12-15', '98\tg/dL\t12-15', '<9.8\tg/dL\t12-15', '9.8\tmg/dL\t12-15', '9.8\tg/dL\t12-16', '9.8\tg/dL\t']) {
    assert.deepEqual(sure(`Hemoglobin\t${wrong}\tL`, platelets), ['Platelets'], wrong);
  }
});

test('invented rows are marked and skipped rows are put back', () => {
  const rows = doubleCheck(['Free T4\t1.14\tng/dL\t0.8-1.8\t', 'Platelets\t398\tx10^3/µL\t150-410\t'], page);
  assert.equal(rows.find((row) => row.text.startsWith('Free T4')).confidence, 0);
  assert.equal(rows.find((row) => row.text.startsWith('Hemoglobin')).confidence, 0);
});

test('columns can come in any order, but a value from another column is marked', () => {
  const across = (text, top) => ({ text, top, bottom: top + 10, cells: [0, 200, 300, 400, 500].map((left) => ({ left, right: left + 60 })), confidence: 90 });
  const rows = [across('Homocysteine\t5.0 - 15.0\tumol/L\t18.6\t16.2', 0), across('Serum Lipase\t13 - 60\tU/L\t71\t55', 20), across('Fructosamine\t200 - 285\tumol/L\t301\t322', 40)];
  const lines = ['Homocysteine\t18.6\tumol/L\t5.0 - 15.0\t\tPrevious: 08/06/2026 16.2', 'Serum Lipase\t71\tU/L\t13 - 60\t\tPrevious: 08/06/2026 55', 'Fructosamine\t301\tumol/L\t200 - 285\t\tPrevious: 08/06/2026 322'];
  assert.deepEqual(doubleCheck(lines, rows).map((row) => row.confidence), [100, 100, 100]);
  const swapped = lines.with(1, 'Serum Lipase\t55\tU/L\t13 - 60\t\tPrevious: 08/06/2026 71');
  assert.deepEqual(doubleCheck(swapped, rows).map((row) => row.confidence), [100, 0, 100]);
  const lost = lines.with(1, 'Serum Lipase\t71\tU/L\t13 - 60');
  assert.deepEqual(doubleCheck(lost, rows).map((row) => row.confidence), [100, 0, 100]);
});

test('only pages the first reader finds clear are allowed', () => {
  assert.deepEqual([80, 45, 0].map((clarity) => clearEnough({ clarity })), [true, false, false]);
});

test('a shadow is evened out and the ink stays dark', () => {
  const [width, height] = [600, 300];
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const ink = (x, y) => y % 30 < 4 && x % 20 < 8;
  for (let i = 0; i < width * height; i++) {
    const [x, y] = [i % width, Math.floor(i / width)];
    data.fill((110 + (x / width) * 140) * (ink(x, y) ? 0.3 : 1), i * 4, i * 4 + 3);
  }
  evenLight({ data, width, height });
  const at = (x, y) => data[(y * width + x) * 4];
  for (const x of [15, 295, 575]) assert.ok(at(x, 15) > 235, `paper at ${x} is ${at(x, 15)}`);
  for (const x of [2, 302, 582]) assert.ok(at(x, 31) < 60, `ink at ${x} is ${at(x, 31)}`);
});
