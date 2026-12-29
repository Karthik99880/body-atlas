import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { extractReport } from '../src/extract/index.js';
import { createApp, linesOf } from './index.js';

const PNG = Buffer.from('89504e470d0a1a0a00', 'hex');
const row = (name, value, unit, range, flag = '') => ({ section: 'Complete Blood Count', name, value, unit, range, flag });
const good = { date: '2026-11-02', rows: [row('Haemoglobin', '9.8', 'g/dL', '12-15', 'L'), row('Platelet Count', '', '', '')] };

let answer;
let asked;
let label = 'none';
const model = createServer(async (request, response) => {
  asked = JSON.parse(Buffer.concat(await request.toArray()));
  const checking = asked.format?.properties.label;
  response.end(JSON.stringify(checking ? { done_reason: 'stop', message: { content: JSON.stringify({ label }) } } : answer));
});
const app = createApp('http://127.0.0.1:18434');
const post = (body, path = '/read') => fetch(`http://127.0.0.1:${app.address().port}${path}`, { method: 'POST', body });

before(async () => {
  model.listen(18434, '127.0.0.1');
  app.listen(0, '127.0.0.1');
  await Promise.all([once(model, 'listening'), once(app, 'listening')]);
});
after(() => [model, app].forEach((server) => { server.closeAllConnections(); server.close(); }));

test('a page becomes lines the report parser accepts', async () => {
  answer = { done_reason: 'stop', message: { content: JSON.stringify(good) } };
  const { lines } = await (await post(PNG)).json();
  const { report, unreadable } = extractReport([lines.join('\n')]);
  assert.equal(asked.messages[0].images[0], PNG.toString('base64'));
  assert.equal(report.patient.reportDate, '2026-11-02');
  assert.deepEqual(report.results.map((r) => [r.id, r.valueText, r.unit, r.flag]), [['hb', '9.8', 'g/dL', 'low']]);
  assert.equal(unreadable.length, 1);
});

test('earlier results keep their date, from the cell or the column heading', () => {
  const rows = [{ ...row('HbA1c', '7.4', '%', '4.0-5.6'), previous: '7.9' }, { ...row('LDL', '158', 'mg/dL', '<100'), previous: '10-May-2026 169' }, { ...row('HDL', '37', 'mg/dL', '40-60'), previous: '-' }];
  const { report } = extractReport([linesOf({ date: '05/12/2026', previousDate: 'Earlier (08/06/2026)', rows }).join('\n')]);
  assert.deepEqual(report.results.map((r) => r.history.map((p) => [p.date, p.value])), [[['2026-06-08', 7.9]], [['2026-05-10', 169]], []]);
});

test('other websites can\'t use the reader', async () => {
  const response = await fetch(`http://127.0.0.1:${app.address().port}/read`, { method: 'POST', body: PNG, headers: { Origin: 'https://example.com' } });
  assert.equal(response.status, 403);
});

test('cut-off and broken answers are refused', async () => {
  for (const bad of [
    { done_reason: 'length', message: { content: JSON.stringify(good) } },
    { done_reason: 'stop', message: { content: '{"rows": [' } },
    { done_reason: 'stop', message: { content: '{}' } },
  ]) {
    answer = bad;
    assert.equal((await post(PNG)).status, 502);
  }
});

test('only pictures sent to /read are accepted', async () => {
  assert.equal((await post('hello')).status, 415);
  assert.equal((await post(PNG, '/other')).status, 404);
  assert.equal((await post(Buffer.alloc(16 * 1024 * 1024))).status, 413);
});

const facts = [{ name: 'Haemoglobin', text: '9.8 g/dL, below the lab range (12-15)' }];
const ask = (question, sent = facts) => post(JSON.stringify({ question, facts: sent }), '/ask');
const says = (said) => { answer = { done_reason: 'stop', message: { content: JSON.stringify(said) } }; };

test('a question is answered from the results sent with it', async () => {
  says({ kind: 'report', tests: ['Haemoglobin', 'Not a test'], answer: 'Haemoglobin carries oxygen. Ask your doctor why it is low.' });
  assert.deepEqual(await (await ask('What does my haemoglobin mean?')).json(), { kind: 'report', tests: ['Haemoglobin'], answer: 'Haemoglobin carries oxygen. Ask your doctor why it is low.' });
  assert.match(asked.messages[1].content, /- Haemoglobin: 9\.8 g\/dL, below the lab range/);
});

test('emergencies never reach MedGemma, and its own warning is used too', async () => {
  asked = null;
  assert.equal((await (await ask('I have chest pain')).json()).kind, 'emergency');
  assert.equal(asked, null);
  says({ kind: 'emergency', tests: [], answer: 'Relax.' });
  assert.match((await (await ask('I feel very odd')).json()).answer, /112/);
});

test('unsafe answers are replaced', async () => {
  says({ kind: 'report', tests: ['Haemoglobin'], answer: 'Yours is 8.9 g/dL.' });
  assert.equal((await (await ask('What is it?')).json()).kind, 'unsafe');
  says({ kind: 'nonsense', tests: [], answer: 'Hello' });
  assert.equal((await (await ask('What is it?')).json()).kind, 'unsafe');
});

test('bad questions are refused', async () => {
  assert.equal((await post('hello', '/ask')).status, 400);
  assert.equal((await ask('')).status, 400);
  assert.equal((await ask('a'.repeat(301))).status, 400);
  assert.equal((await ask('What is it?', [])).status, 400);
  assert.equal((await ask('What is it?', Array(2000).fill({ name: 'Haemoglobin', text: 'x'.repeat(40) }))).status, 413);
  assert.equal((await fetch(`http://127.0.0.1:${app.address().port}/ask`, { method: 'POST', body: '{}', headers: { Origin: 'https://example.com' } })).status, 403);
});

test('the separate safety check stops a question before it is answered', async () => {
  says({ kind: 'report', tests: ['Haemoglobin'], answer: 'Haemoglobin carries oxygen.' });
  label = 'symptom';
  const said = await (await ask('I feel a bit off')).json();
  label = 'nonsense';
  const broken = await ask('What is it?');
  label = 'none';
  assert.equal(said.kind, 'symptom');
  assert.match(said.answer, /112/);
  assert.equal(broken.status, 502);
});

test('waking MedGemma sends no report or question', async () => {
  assert.deepEqual(await (await post('', '/wake')).json(), { ready: true });
  assert.deepEqual(asked.messages, []);
});
