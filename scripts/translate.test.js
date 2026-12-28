import assert from 'node:assert/strict';
import test from 'node:test';
import { doctorIn, problemsIn, questionIn, translated } from '../src/content/languages.js';
import { questionFor } from '../src/results.js';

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

test('translated doctor questions keep every name and number', () => {
  const r = { name: 'ESR', value: 40, unit: 'mm/hr', range: { text: '0-20' }, date: '2026-11-02', history: [{ date: '2026-05-10', value: 31 }] };
  const numbers = (text) => text.match(/\d+/g).sort();
  for (const language of ['hi', 'te']) {
    for (const flag of ['low', 'high', 'abnormal', 'unclassified']) {
      const own = questionIn(language, { ...r, flag });
      assert.deepEqual(numbers(own), numbers(questionFor({ ...r, flag })));
      assert.ok(own.includes('ESR') && !own.includes('undefined'));
    }
    assert.equal(doctorIn(language).general.length, 4);
  }
  assert.equal(questionIn('en', r), null);
});
