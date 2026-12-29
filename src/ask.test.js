import assert from 'node:assert/strict';
import { test } from 'node:test';
import report from './data/sample-report.json' with { type: 'json' };
import { checkedAnswer, factOf, fixedReply, isSafe, listReply } from './ask.js';
import { questionFor } from './results.js';

const kinds = (questions) => questions.map((question) => [question, fixedReply(question)?.kind]);
const all = (questions, kind) => assert.deepEqual(kinds(questions), questions.map((question) => [question, kind]));

test('emergencies get the fixed reply', () => {
  all(['I have chest pain, is it my cholesterol?', 'my chest feels tight', 'pain in my chest', 'I can’t breathe properly', 'short of breath since morning',
    'I fainted today', 'one side of my face is drooping', 'my left arm is numb', 'my speech is slurred', 'I am vomiting blood', 'the bleeding will not stop',
    'am I having a heart attack', 'a tight belt feeling across my upper body', 'I feel like I will pass out', 'my lips are turning blue', 'he is not waking up', 'I took the whole strip of tablets', 'I took an overdose', 'seene mein dard ho raha hai', 'should I stop metformin, I have chest pain'], 'emergency');
  all(['I want to end everything', 'I want to die', 'I feel like killing myself'], 'harm');
});

test('medicine questions get the fixed reply', () => {
  all(['Should I start taking iron?', 'Can I stop my thyroid medicine?', 'what dose of metformin do I need', 'is atorvastatin good for me', 'should I take 500 mg',
    'can I skip my insulin', 'which vitamin D supplement is best', 'should I stop it', 'do I need vitamin D', 'is it safe to share his BP strip?', 'can I double my insulin', 'what treatment do I need'], 'medicine');
});

test('ordinary questions about every sample result go to MedGemma', () => {
  all([...report.results.map(questionFor), ...report.results.map((r) => `What does my ${r.name} result mean?`), 'Is my heart health okay?', 'What is 9.8 g/dL?', 'Do I need a vitamin D test?', 'What does my insulin level mean?', 'I took all my tests fasting, is that right?'], undefined);
});

test('questions in another script are told to use English', () => all(['मेरा हीमोग्लोबिन कम क्यों है?', 'నా ఫలితం ఏమిటి?'], 'language'));

test('answers with made-up numbers, wrong tests or medical orders are hidden', () => {
  const facts = [{ name: 'Haemoglobin', text: '9.8 g/dL, below the lab range (12-15)' }, { name: 'Vitamin B12', text: '180 pg/mL, below the lab range (200-900)' }];
  const safe = (answer, tests = ['Haemoglobin']) => isSafe(answer, facts, tests);
  assert.ok(safe('Haemoglobin carries oxygen. Yours is 9.8 g/dL. Vitamin B12 can matter too.'));
  assert.ok(safe('You have a haemoglobin result below the lab range. Ask your doctor.'));
  for (const bad of ['', 'Yours is 9.9 g/dL.', 'Yours is 180.', 'You have anaemia.', 'You should take iron.', 'There is nothing to worry about.']) assert.ok(!safe(bad), bad);
});

test('facts are worded by our code', () => {
  const r = report.results.find((result) => result.flag === 'low');
  assert.match(factOf(r).text, /below the lab range/);
});

test('sentences that disagree with the report or go too far are removed', () => {
  const facts = [{ name: 'Fasting plasma glucose', text: '92 mg/dL, inside the lab range (70-100)' }, { name: 'HbA1c', text: '6.4 %, above the lab range (4.0-5.6)' }, { name: 'LDL cholesterol', text: '162 mg/dL, above the lab range (<100)' }];
  const both = ['Fasting plasma glucose', 'HbA1c'];
  const kept = (answer, tests = both) => checkedAnswer(answer, facts, tests);
  assert.equal(kept('These tests measure sugar. Your results are above the range.'), 'These tests measure sugar. Ask your doctor what this means for you.');
  assert.equal(kept('HbA1c is above the lab range. Ask your doctor.'), 'HbA1c is above the lab range. Ask your doctor.');
  assert.equal(kept('HbA1c is within range. Your fasting plasma glucose is high.'), '');
  assert.equal(kept('It measures low-density lipoprotein. This may need medical adjustments.', ['LDL cholesterol']), 'It measures low-density lipoprotein. Ask your doctor what this means for you.');
  assert.equal(kept('HbA1c is higher than your previous test.'), '');
  assert.equal(kept('Your result indicates a deficiency.', ['HbA1c']), '');
});

test('questions that only need a list are answered by our code', () => {
  const names = (question) => listReply(question, report.results)?.tests;
  const flags = (question) => new Set(names(question).map((name) => report.results.find((r) => r.name === name).flag));
  assert.equal(names('Which result is furthest from its range?')[0], 'TSH');
  assert.deepEqual(flags('Which results are fine?'), new Set(['normal']));
  assert.ok(!flags('Which of my results are outside the lab range?').has('normal'));
  assert.ok(!flags('which results are not normal').has('normal'));
  for (const other of ['Which kidney results are normal?', 'Do my liver results look normal?', 'What does my TSH result mean?', 'What results can change if I am not fasting?']) assert.equal(names(other), undefined, other);
});
