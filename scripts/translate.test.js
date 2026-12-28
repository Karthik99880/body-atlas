import assert from 'node:assert/strict';
import test from 'node:test';
import { problemsIn, translated } from '../src/content/languages.js';

test('drafts with missing text or changed numbers are caught', () => {
  const source = { goal: 'Below 5.6 for 2 months.' };
  const check = (goal) => problemsIn(source, { goal }, 'hi').length;
  assert.equal(check('२ महीने तक 5.6 से कम रखें।'), 0);
  for (const wrong of ['2 महीने तक 56 से कम रखें।', 'Below 5.6 for 2 months.', undefined, '2 5.6 से']) assert.equal(check(wrong), 1);
});

test('a missing or doubtful translation falls back to English', () => {
  const english = 'Regular activity and meals with fibre-rich foods can help manage glucose.';
  assert.match(translated('hba1c', 'habits', english, 'te'), /\p{Script=Telugu}/u);
  assert.equal(translated('hba1c', 'habits', `${english} Try 30 minutes.`, 'te'), null);
  assert.equal(translated('other-ana', 'habits', english, 'te'), null);
  assert.equal(translated('hba1c', 'habits', english, 'en'), null);
});
