import test from 'node:test';
import assert from 'node:assert/strict';
import { boundedScale, MAX_CANVAS_PIXELS } from './limits.js';

test('bounded scale keeps ordinary pages unchanged and limits tall pages including second look', () => {
  assert.equal(boundedScale(2400, 3400, 1, 1.25), 1);
  const scale = boundedScale(2400, 50000, 1, 1.25);
  const unroundedPixels = 2400 * 50000 * scale ** 2 * 1.25 ** 2;
  assert.ok(unroundedPixels <= MAX_CANVAS_PIXELS + 1e-6);
});
