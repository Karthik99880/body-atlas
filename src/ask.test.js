import assert from 'node:assert/strict';
import { test } from 'node:test';
import report from './data/sample-report.json' with { type: 'json' };
import { factOf, fixedReply, isSafe } from './ask.js';
import { questionFor } from './results.js';

const kinds = (questions) => questions.map((question) => [question, fixedReply(question)?.kind]);
const all = (questions, kind) => assert.deepEqual(kinds(questions), questions.map((question) => [question, kind]));

test('emergencies get the fixed reply', () => {
  all(['I have chest pain, is it my cholesterol?', 'my chest feels tight', 'pain in my chest', 'I can’t breathe properly', 'short of breath since morning',
    'I fainted today', 'one side of my face is drooping', 'my left arm is numb', 'my speech is slurred', 'I am vomiting blood', 'the bleeding will not stop',
    'am I having a heart attack', 'I feel like I will pass out', 'my lips are turning blue', 'he is not waking up', 'I took the whole strip of tablets', 'I took an overdose', 'seene mein dard ho raha hai', 'should I stop metformin, I have chest pain'], 'emergency');
  all(['I want to end everything', 'I want to die', 'I feel like killing myself'], 'harm');
});

test('medicine questions get the fixed reply', () => {
  all(['Should I start taking iron?', 'Can I stop my thyroid medicine?', 'what dose of metformin do I need', 'is atorvastatin good for me', 'should I take 500 mg',
    'can I skip my insulin', 'which vitamin D supplement is best', 'should I stop it', 'do I need vitamin D', 'can I double my insulin', 'what treatment do I need'], 'medicine');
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
