import { factOf, fixedReply, listReply } from './ask.js';
import { $, el } from './dom.js';
import { priorities } from './results.js';

export function createAskBox({ reportNow, confirm, addNote }) {
  let agreed = false;
  let turn = 0;
  let request = null;

  function examples() {
    const [first, second = first] = [...priorities(reportNow().results), ...reportNow().results];
    if (!first) return [];
    return [`What does my ${first.name} result mean?`, `What should I ask my doctor about my ${second.name} result?`, 'Which of my results are outside the lab range?'];
  }

  function reset() {
    turn += 1;
    request?.abort();
    $('ask-question').value = '';
    $('ask-send').disabled = false;
    $('ask-answer').replaceChildren();
    $('ask-examples').hidden = false;
    $('ask-examples').replaceChildren(...examples().map((text) =>
      el('button', { type: 'button', onclick: () => { $('ask-question').value = text; ask(); } }, text)));
  }

  function show(question, { kind, answer, tests }) {
    const urgent = ['harm', 'emergency', 'symptom'].includes(kind);
    const facts = tests.flatMap((name) => reportNow().results.filter((r) => r.name === name)).map(factOf);
    const list = el('ul', {}, ...facts.map((fact) => el('li', {}, el('strong', {}, fact.name), el('span', {}, fact.text))));
    const add = el('button', { type: 'button', onclick: () => { addNote(question); add.disabled = true; add.textContent = 'Added to For your doctor'; } }, 'Save this question for my doctor');
    $('ask-answer').className = urgent ? 'urgent' : '';
    $('ask-answer').replaceChildren(
      el('p', {}, answer),
      kind === 'list' || facts.length <= 3 ? list : el('details', {}, el('summary', {}, `See the ${facts.length} results used`), list),
      el('small', {}, kind === 'report' ? 'Written by AI from your report. Not medical advice.' : 'Standard reply from Body Atlas, not written by AI.'),
      urgent ? '' : add);
    $('ask-examples').hidden = true;
  }

  async function ask() {
    const question = $('ask-question').value.trim();
    if (!question || $('ask-send').disabled) return;
    const fixed = fixedReply(question) ?? listReply(question, reportNow().results);
    if (fixed) return show(question, fixed);
    agreed ||= await confirm('Send your question to MedGemma?',
      'Your question and the results in this report are sent to the Body Atlas server. They aren\'t saved there. Your saved name isn\'t sent, so please don\'t type names, phone numbers or addresses in a question.',
      true, 'Send', 'Don\'t send');
    if (!agreed) return;
    const mine = ++turn;
    $('ask-send').disabled = true;
    $('ask-examples').hidden = true;
    $('ask-answer').className = '';
    const progress = el('p', {}, 'MedGemma is reading your results. This usually takes about 10 seconds.');
    request = new AbortController();
    const stop = el('button', { type: 'button', onclick: () => {
      turn += 1;
      request.abort();
      $('ask-send').disabled = false;
      $('ask-answer').replaceChildren(el('p', {}, 'Stopped. Your question is still in the box.'));
    } }, 'Stop');
    $('ask-answer').replaceChildren(progress, stop);
    const slow = setTimeout(() => { progress.textContent = 'MedGemma is still starting up. The first answer can take about a minute.'; }, 15_000);
    let said;
    try {
      const response = await fetch('/ask', { method: 'POST', signal: request.signal, body: JSON.stringify({ question, facts: reportNow().results.map(factOf) }) });
      said = await response.json();
      if (!response.ok) throw new Error(said.error);
    } catch (error) {
      said = { kind: 'offline', tests: [], answer: `MedGemma couldn't answer. ${error instanceof TypeError ? 'The Body Atlas server could not be reached.' : error.message} Your question can still go in your notes.` };
    }
    clearTimeout(slow);
    if (mine !== turn) return;
    $('ask-send').disabled = false;
    show(question, said);
  }

  $('ask-form').onsubmit = (event) => { event.preventDefault(); ask(); };
  $('ask-question').onkeydown = (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    ask();
  };
  $('ask-question').oninput = () => { if (!$('ask-question').value && !$('ask-send').disabled) reset(); };
  return { reset, wake: () => { fetch('/wake', { method: 'POST' }).catch(() => {}); } };
}
