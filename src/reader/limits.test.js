import test from 'node:test';
import assert from 'node:assert/strict';
import { boundedScale } from './limits.js';

test('bounded scale keeps ordinary pages unchanged and limits tall pages including second look', () => {
  assert.equal(boundedScale(2400, 3400, 1, 1.25), 1);
  const scale = boundedScale(2400, 50000, 1, 1.25);
  assert.ok(scale < 1);
  assert.ok(Math.ceil(Math.ceil(2400 * scale) * 1.25) * Math.ceil(Math.ceil(50000 * scale) * 1.25) <= 40_000_000);
});
