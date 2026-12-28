import { $, el } from './dom.js';
import { amend, readLine } from './extract/index.js';
import { formatDate, printed } from './results.js';

export const FLAG_LABELS = {
  low: 'Below range', normal: 'In range', high: 'Above range', abnormal: 'Abnormal', unclassified: 'Unclassified',
};

const STRIP_HEIGHT = 36;

function strip(sheet, line) {
  const row = sheet?.rows[line];
  if (!row?.cells.length) return '';
  const { url, width } = sheet.picture;
  const pad = (row.bottom - row.top) * 0.4;
  const scale = STRIP_HEIGHT / (row.bottom - row.top + pad * 2);
  const pieces = row.cells.map(({ left, right }) => {
    const piece = el('span');
    piece.style.width = `${(right - left + pad * 2) * scale}px`;
    piece.style.backgroundImage = `url(${url})`;
    piece.style.backgroundSize = `${width * scale}px`;
    piece.style.backgroundPosition = `${(pad - left) * scale}px ${(pad - row.top) * scale}px`;
    return piece;
  });
  const picture = el('div', { className: 'strip', role: 'img' }, ...pieces);
  picture.setAttribute('aria-label', `Picture of this line. Text read from it: ${row.text.replace(/\s+/g, ' ')}`);
  return picture;
}

export function reviewReport({ name, sheets, report, unreadable, sources }) {
  let serial = 0;
  const rows = [];
  const today = new Date().toISOString().slice(0, 10);
  const field = (label, value, size, test) => {
    const input = el('input', { type: 'text', value: value ?? '', autocomplete: 'off', size });
    input.setAttribute('aria-label', `${test}, ${label.toLowerCase()}`);
    return { input, label: el('label', {}, label, input) };
  };

  function refresh() {
    const waiting = rows.filter((row) => !row.tick.checked).length;
    const date = $('review-date').value;
    const why = !rows.length ? 'No results to add yet.'
      : !date ? 'Add the report date to continue.'
        : date > today ? 'The report date is in the future.'
          : waiting ? `${waiting} of ${rows.length} still to check or remove.` : `${rows.length} results ready to add.`;
    $('review-state').textContent = why;
    $('review-save').disabled = !rows.length || !date || date > today || waiting > 0;
  }

  function addRow(result, sheet, line, checked, clash) {
    const id = `check-${serial++}`;
    const { name: test } = result;
    const value = field('Result', [result.op, result.valueText].filter(Boolean).join(' '), 10, test);
    const unit = field('Unit', result.unit, 8, test);
    const range = field('Lab range', result.range?.text, 10, test);
    const flag = el('span', { className: 'flag' });
    const tick = el('input', { type: 'checkbox', checked: checked && !clash });
    tick.setAttribute('aria-label', `${test} matches my report`);
    const decimals = (result.range?.text.match(/^(\d+\.?\d*)\s*[-–]\s*(\d+\.?\d*)$/) ?? []).slice(1).map((n) => n.includes('.'));
    const { low, high } = result.range ?? {};
    const farOff = typeof result.value === 'number' && ((high && result.value > high * 3) || (low && result.value < low / 3));
    const unsure = sheet?.scanned && (farOff || sheet.rows[line]?.confidence < 75 || /^p(?:i?u\/ml|g\/dl)$/i.test(result.unit ?? '') || (decimals.length && decimals[0] !== decimals[1]));
    const row = { tick, result };
    let base = result;
    const fields = () => ({ valueText: value.input.value, unit: unit.input.value, range: range.input.value });
    if (clash === undefined) {
      const expected = amend({ id: result.testId ?? result.id }, fields())?.flag;
      if (expected && expected !== 'unclassified' && ['low', 'normal', 'high'].includes(result.flag) && expected !== result.flag) clash = expected;
    }
    let choice = clash ? el('select', { onchange: () => { tick.checked = false; show(); refresh(); } },
      el('option', { value: '', disabled: true, selected: true }, 'Choose a flag'),
      el('option', { value: result.flag }, `${FLAG_LABELS[result.flag]} (printed)`),
      el('option', { value: clash }, `${FLAG_LABELS[clash]} (from the range)`)) : null;
    const show = () => {
      const next = amend(base, fields());
      if (!choice && clash && next && next.valueText === base.valueText && next.op === base.op && next.range?.text === base.range?.text) {
        choice = clashBox.querySelector('select');
        choice.value = '';
        item.append(clashBox);
      }
      if (next && choice) next.flag = choice.value || 'unclassified';
      row.result = next;
      flag.textContent = next ? FLAG_LABELS[next.flag] : 'Can\'t be read. Fix the result or range.';
      item.className = `check ${next?.flag ?? 'broken'}`;
      tick.disabled = !next || Boolean(choice && !choice.value);
      return next;
    };
    const remove = el('button', { type: 'button', onclick: () => {
      rows.splice(rows.indexOf(row), 1);
      const next = item.nextElementSibling ?? item.previousElementSibling;
      item.remove();
      (next?.querySelector('input') ?? $('review-cancel')).focus();
      refresh();
    } }, 'Remove');
    remove.setAttribute('aria-label', `Remove ${result.name}`);
    const past = result.history.length ? el('div', { className: 'past' },
      el('small', {}, `Earlier readings: ${result.history.map((p) => `${printed(p)} on ${formatDate(p.date)}`).join(', ')}`),
      el('button', { type: 'button', onclick: () => { base = { ...base, history: [] }; past.remove(); show(); value.input.focus(); } }, 'Leave out earlier')) : '';
    const clashBox = choice && el('label', { className: 'unsure' }, 'The printed flag and range disagree. Which matches your report?', choice);
    const item = el('li', {},
      el('div', { className: 'check-name' }, el('strong', { id }, result.name), flag),
      strip(sheet, line),
      el('div', { className: 'check-fields' }, value.label, unit.label, range.label,
        el('label', { className: 'tick' }, tick, 'Matches my report'), remove),
      result.date && result.date !== report.patient.reportDate ? el('small', { className: 'unsure' }, `Dated ${formatDate(result.date)}, not the report date.`) : '',
      clashBox ?? '',
      past,
      unsure ? el('small', { className: 'unsure', id: `${id}-unsure` }, sheet.model
        ? 'The two readers didn\'t fully agree on this line, so look closely at each number, decimal point and unit.'
        : 'This line may have been misread, so look closely at each number, decimal point and unit.') : '');
    item.setAttribute('role', 'group');
    item.setAttribute('aria-labelledby', id);
    if (unsure) tick.setAttribute('aria-describedby', `${id}-unsure`);
    for (const { input } of [value, unit, range]) {
      input.oninput = () => { clashBox?.remove(); choice = null; show(); tick.checked = false; refresh(); };
    }
    tick.onchange = refresh;
    show();
    if (!row.result) tick.checked = false;
    rows.push(row);
    $('review-rows').append(item);
  }

  function addMissed({ text, sheet: number, line, page, panel }) {
    const sheet = sheets[number];
    const others = Boolean(sheet.rows[line]?.model);
    const input = el('input', { type: 'text', value: text.replace(/\t+/g, others ? ' | ' : ' ').replace(/\s+/g, ' ').trim(), autocomplete: 'off' });
    input.setAttribute('aria-label', 'Text of this line');
    const problem = el('small', { role: 'status' });
    const item = el('li', { className: 'check' }, strip(sheet, line), el('div', { className: 'check-fields' }, input,
      el('button', { type: 'button', onclick: () => {
        const result = readLine(input.value, { panel, page, others });
        if (!result) {
          problem.textContent = others ? 'Still not clear. Use: test name | result | unit | range.'
            : 'Still not clear. Use: test name, result, unit, range. Tests Body Atlas doesn\'t know can\'t be added.';
          return;
        }
        item.remove();
        addRow(result, sheet, line, false);
        $('review-missed-box').hidden = !$('review-missed').children.length;
        $('review-rows').lastElementChild.scrollIntoView({ block: 'nearest' });
        $('review-rows').lastElementChild.querySelector('input').focus();
        refresh();
      } }, 'Read this line')), problem);
    $('review-missed').append(item);
  }

  const scanned = sheets.some((sheet) => sheet.scanned);
  $('review-title').textContent = `Check ${name}`;
  $('review-intro').textContent = scanned
    ? 'This was read from a picture, which can go wrong: 1.4 can turn into 14. Compare every line with the picture of it, then tick it.'
    : 'Compare these with your report. Untick, fix or remove anything that looks wrong.';
  $('review-name').value = report.patient.displayName;
  $('review-date').value = report.patient.reportDate ?? '';
  $('review-date').max = today;
  $('review-date').oninput = refresh;
  $('review-rows').replaceChildren();
  $('review-missed').replaceChildren();
  report.results.forEach((result, i) => {
    const sheet = sheets[sources[i].sheet];
    addRow(result, sheet, sources[i].line, !sheet.scanned, sources[i].clash);
  });
  const isWarning = (item) => !item.reason.startsWith('Unrecognised');
  const likely = unreadable.filter((item) => item.likely && !isWarning(item));
  const others = unreadable.filter((item) => !item.likely && !isWarning(item));
  const empty = sheets.flatMap((_, i) => (sources.some((s) => s.sheet === i) || likely.some((u) => u.sheet === i) ? [] : [i + 1]));
  const warnings = [
    ...sheets.flatMap(({ notice }, i) => (notice ? [`Page ${i + 1}: ${notice}`] : [])),
    ...unreadable.filter(isWarning).map(({ page, reason }) => `Page ${page}: ${reason}.`),
    ...(empty.length ? [`No results were found on page ${empty.join(', ')}.`] : []),
    ...(likely.length ? [`${likely.length} ${likely.length === 1 ? 'line' : 'lines'} that may be results couldn't be read. See the end of this list.`] : []),
  ];
  $('review-warnings').replaceChildren(...warnings.map((text) => el('li', {}, text)));
  $('review-warnings').hidden = !warnings.length;
  likely.forEach(addMissed);
  $('review-missed-box').hidden = !likely.length;
  $('review-others-box').hidden = !others.length;
  $('review-others-title').textContent = `Other text that wasn't used (${others.length})`;
  $('review-others').replaceChildren(...others.map(({ text, page }) => el('li', {}, `Page ${page}: ${text.replace(/\s+/g, ' ').trim()}`)));
  refresh();

  const dialog = $('review');
  dialog.returnValue = '';
  dialog.showModal();
  dialog.scrollTop = 0;
  return new Promise((done) => {
    $('review-cancel').onclick = () => dialog.close('');
    $('review-save').onclick = () => {
      const left = $('review-missed').childElementCount;
      const issues = unreadable.filter(isWarning).map(({ page, reason }) => `Page ${page}: ${reason}`);
      if (empty.length) issues.push(`Pages without results: ${empty.join(', ')}`);
      if (left) issues.push(`Possible results left out: ${left}`);
      if (!issues.length || window.confirm([...issues, 'Add the checked results anyway?'].join('\n'))) dialog.close('save');
    };
    dialog.onclose = () => {
      for (const sheet of sheets) URL.revokeObjectURL(sheet.picture.url);
      if (dialog.returnValue !== 'save') return done(null);
      const reportDate = $('review-date').value;
      const seen = new Map();
      const results = rows.map(({ result }) => {
        const testId = result.testId ?? result.id;
        const n = (seen.get(testId) ?? 0) + 1;
        seen.set(testId, n);
        const { testId: _, ...rest } = result;
        const date = !result.date || result.date === report.patient.reportDate ? reportDate : result.date;
        return n > 1 ? { ...rest, id: `${testId}-${n}`, testId, date } : { ...rest, id: testId, date };
      });
      done({ patient: { displayName: $('review-name').value.trim(), reportDate, pages: sheets.length }, results });
    };
  });
}
