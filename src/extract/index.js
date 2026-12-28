import { validateReport } from '../data/schema.js';
import explanations from '../content/explanations.json' with { type: 'json' };

const panels = [
  ['CBC', 'blood', ['Complete blood count', 'Haematology', 'Hematology'], {
    hb: 'Haemoglobin', rbc: 'RBC count', pcv: 'Packed cell volume', mcv: 'MCV', mch: 'MCH',
    mchc: 'MCHC', rdw: 'RDW-CV', wbc: 'Total WBC count', neut: 'Neutrophils',
    lymph: 'Lymphocytes', mono: 'Monocytes', eos: 'Eosinophils', baso: 'Basophils',
    plt: 'Platelet count', smear: 'Peripheral smear', crp: 'C-reactive protein (CRP)', esr: 'ESR', mpv: 'MPV',
    anc: 'Absolute neutrophil count', alc: 'Absolute lymphocyte count',
    aec: 'Absolute eosinophil count', retic: 'Reticulocyte count',
  }],
  ['Iron studies', 'blood', ['Iron profile', 'Anaemia profile', 'Anemia profile'], {
    iron: 'Serum iron', ferritin: 'Ferritin', tibc: 'Total iron-binding capacity (TIBC)',
    tsat: 'Transferrin saturation',
  }],
  ['Clotting', 'blood', ['Coagulation', 'Coagulation profile', 'Coagulation studies'], {
    pt: 'Prothrombin time (PT)', inr: 'INR', aptt: 'APTT',
  }],
  ['Liver', 'liver', ['LFT', 'Liver function tests'], {
    alt: 'ALT (SGPT)', ast: 'AST (SGOT)', alp: 'Alkaline phosphatase (ALP)',
    tbil: 'Total bilirubin', albumin: 'Serum albumin', tprotein: 'Total protein',
    hbsag: 'HBsAg (hepatitis B surface antigen)', dbil: 'Direct bilirubin', ibil: 'Indirect bilirubin',
    ggt: 'GGT', globulin: 'Globulin', agratio: 'Albumin/globulin ratio',
  }],
  ['Kidney', 'kidneys', ['KFT', 'RFT', 'Renal function tests', 'Kidney function tests'], {
    urea: 'Blood urea', creat: 'Serum creatinine', uric: 'Uric acid', microalb: 'Urine microalbumin',
    bun: 'Blood urea nitrogen (BUN)', egfr: 'eGFR',
  }],
  ['Electrolytes', 'kidneys', ['Serum electrolytes'], {
    sodium: 'Sodium', potassium: 'Potassium', chloride: 'Chloride', bicarb: 'Bicarbonate', magnesium: 'Magnesium',
  }],
  ['Lipid', 'heart', ['Lipids', 'Lipid profile', 'Lipid panel'], {
    tc: 'Total cholesterol', tg: 'Triglycerides', hdl: 'HDL cholesterol',
    ldl: 'LDL cholesterol', vldl: 'VLDL cholesterol',
    nonhdl: 'Non-HDL cholesterol', tcratio: 'Total cholesterol/HDL ratio',
  }],
  ['Diabetes', 'pancreas', ['Blood sugar'], {
    fbs: 'Fasting plasma glucose', hba1c: 'HbA1c', ppbs: 'Glucose after a meal',
    rbs: 'Random glucose', insulin: 'Fasting insulin',
  }],
  ['Thyroid', 'thyroid', ['Thyroid profile', 'Thyroid function tests'], {
    tsh: 'TSH', t3: 'Total T3', t4: 'Total T4', ft3: 'Free T3', ft4: 'Free T4',
  }],
  ['Vitamins', 'whole-body', [], { b12: 'Vitamin B12', folate: 'Folate' }],
  ['Vitamins', 'bones', [], { vitd: 'Vitamin D (25-OH)' }],
  ['Bone', 'bones', [], { calcium: 'Serum calcium', phosphorus: 'Phosphorus' }],
  ['Prostate', 'urinary', [], { psa: 'PSA (prostate-specific antigen)' }],
  ['Urine routine', 'urinary', ['Urine', 'Urinalysis', 'Urine examination', 'Urine routine examination'], {
    urine_colour: 'Colour', urine_sg: 'Specific gravity', urine_ph: 'pH', urine_protein: 'Protein',
    urine_glucose: 'Glucose', urine_ketones: 'Ketones', urine_pus: 'Pus cells',
    urine_appearance: 'Appearance', urine_blood: 'Blood', urine_bilirubin: 'Bilirubin',
    urine_urobilinogen: 'Urobilinogen', urine_nitrite: 'Nitrite', urine_le: 'Leukocyte esterase',
    urine_rbc: 'Red blood cells', urine_epithelial: 'Epithelial cells', urine_casts: 'Casts',
    urine_crystals: 'Crystals', urine_bacteria: 'Bacteria',
  }],
];

const secondary = { hb: 'whole-body', crp: 'whole-body', alp: 'bones', ldl: 'whole-body',
  hba1c: 'whole-body', vitd: 'whole-body', esr: 'whole-body', ferritin: 'whole-body', pt: 'liver',
  inr: 'liver', nonhdl: 'whole-body', magnesium: 'whole-body', phosphorus: 'kidneys', folate: 'blood', b12: 'blood' };
const generalHeadings = /^(?:(?:clinical |routine )?(?:biochemistry|pathology|serology|immunology|microbiology)|immunoassay|hormones?|stool(?: examination)?)$/;
const urineParts = /^(?:physical|chemical|microscopic(?:al)?)(?: examination)?$|^microscopy$/;
const headings = new Map();
const labels = new Map();
const urineLabels = new Map();
const key = text => text.trim().toLowerCase().replace(/\s+/g, ' ');

for (const [panel, system, titles, tests] of panels) {
  for (const title of [panel, ...titles]) headings.set(key(title), panel);
  for (const [id, name] of Object.entries(tests)) {
    for (const label of [name, ...explanations[id].aliases]) {
      (system === 'urinary' && id !== 'psa' ? urineLabels : labels).set(key(label), { id, name, panel, system });
    }
  }
}

const number = String.raw`[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)`;
const numeric = new RegExp('^(<=|>=|[<>≤≥])?\\s*(' + number + ')$');
const interval = new RegExp('^(' + number + ')\\s*(?:-|–|—|to)\\s*(' + number + ')$', 'i');
const bound = new RegExp('^(<=|>=|[<>≤≥])\\s*(' + number + ')$');
const unit = new RegExp('^(?:' + [
  String.raw`(?:mg|gm?|µg|μg)?%|g\/?dl|fl|pg|(?:sec(?:ond)?s?|ratio|index)`,
  String.raw`(?:[munpfµμ]|mc)?(?:g|gm|mol|eq|i?u)\/(?:[dmµμu]?l|cmm|mm3|mm³|hpf|g|mg|24 ?hrs?)`,
  String.raw`[µμmu]?i?u\/m?l|(?:cells?|copies|millions?|lakhs?|thou(?:sands?)?|mill?)\s*\/\s*(?:[µμum]?l|cu\.?\s?mm|cmm|mm3|mm³|hpf|lpf)`,
  String.raw`(?:[x×]\s*)?10(?:\^\d+|[³⁶⁹]|\*\d+)\s*\/\s*[µμum]?l`,
  String.raw`mm(?:\/|\s)?(?:1st\s)?(?:hr|hour|h)|ml\/min(?:\/1\.73\s?m(?:2|²|\^2))?`,
  String.raw`\/\s?(?:hpf|lpf|cmm|cu\.?mm|mm3|mm³|[µμu]l)`,
].join('|') + ')$', 'i');
const flags = new Map([
  ['l', 'low'], ['low', 'low'], ['↓', 'low'], ['h', 'high'], ['high', 'high'], ['↑', 'high'],
  ['n', 'normal'], ['normal', 'normal'], ['a', 'abnormal'], ['abnormal', 'abnormal'],
  ['*', 'abnormal'], ['unclassified', 'unclassified'],
]);
const finding = /^(?:nil|clear|negative|positive|non[ -]?reactive|reactive|trace|absent|present|not detected|detected|none(?: seen)?|few|many|occasional|normal|[1-4]?\+{1,4})$/i;
const descriptions = ['smear', 'urine_colour', 'urine_appearance', 'urine_crystals', 'urine_casts'];
const perField = ['urine_pus', 'urine_rbc', 'urine_epithelial', 'urine_casts'];
const wholePercent = ['neut', 'lymph', 'mono', 'eos', 'baso'];
const missing = /(?:[?�]|\b(?:unreadable|illegible|unclear|unknown|pending|N\/A)\b)/i;
const toNumber = text => Number(text.replaceAll(',', ''));

const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function dateOf(text) {
  const yearFirst = text.match(/^(\d{4})[-/](\d\d)[-/](\d\d)$/);
  const dayFirst = text.match(/^(\d\d?)[-/.](\d\d?|[a-z]{3})[-/.](\d{4})$/i);
  if (!yearFirst && !dayFirst) return null;
  const [year, month, day] = yearFirst ? yearFirst.slice(1) : dayFirst.slice(1).reverse();
  const monthNumber = /\d/.test(month) ? month : months.indexOf(month.toLowerCase()) + 1;
  const iso = [year, String(monthNumber).padStart(2, '0'), day.padStart(2, '0')].join('-');
  const date = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().startsWith(iso) ? iso : null;
}

function reading(text, id) {
  const match = text.match(numeric);
  if (match) {
    const value = toNumber(match[2]);
    if (!Number.isFinite(value)) return null;
    const op = match[1] === '≤' ? '<=' : match[1] === '≥' ? '>=' : match[1] || null;
    return { value, valueText: match[2], op };
  }
  if (missing.test(text) || !text) return null;
  const description = descriptions.includes(id) && /^[a-z]/i.test(text);
  if (description || finding.test(text) || (perField.includes(id) && interval.test(text))) {
    return { value: text, valueText: text, op: null };
  }
  return null;
}

function reference(text, id) {
  const plain = text.replace(/^(?:desirable|optimal|normal|adults?|non[- ]?diabetic)\s*[:=]?\s*(?=\S)/i, '')
    .replace(/^(?:up\s?to|below or equal to)\s*/i, '<=').replace(/^(?:less than|below)\s*/i, '<')
    .replace(/^(?:more than|greater than|above)\s*/i, '>');
  const pair = plain.match(interval);
  const limit = plain.match(bound);
  let low = null, high = null;
  if (pair) {
    low = toNumber(pair[1]);
    high = toNumber(pair[2]);
    if (low > high) return null;
  } else if (limit) {
    if (/^[<≤]/.test(limit[1])) high = toNumber(limit[2]);
    else low = toNumber(limit[2]);
  } else if (!finding.test(text) && !descriptions.includes(id)) return null;
  return { low, high, text, ...(/^[<>](?!=)/.test(plain) ? { strict: true } : {}) };
}

function compare({ value, op }, range) {
  if (!range) return 'unclassified';
  if (typeof value !== 'number') return key(value) === key(range.text) ? 'normal' : 'unclassified';
  const { low, high, strict } = range;
  if (low === null && high === null) return 'unclassified';
  const least = op?.startsWith('<') ? 0 : value;
  const most = op?.startsWith('>') ? Infinity : value;
  const past = op === '>', short = op === '<';
  if (high !== null && (least > high || (least === high && (strict || past)))) return 'high';
  if (low !== null && (most < low || (most === low && (strict || short)))) return 'low';
  const underHigh = high === null || most < high || (most === high && (!strict || short));
  const overLow = low === null || least > low || (least === low && (!strict || past));
  return underHigh && overLow ? 'normal' : 'unclassified';
}

const extras = /\s*[([](?:serum|plasma|edta|whole blood|blood|spot|calculated|hplc|clia|eclia|cmia|photometr\w*|enzymatic|ifcc|jaffe\w*|kinetic|direct ise|ise|god[- ]?pod|electrical impedance|westergren|ngsp)[^)\]]*[)\]]$|,\s*(?:serum|plasma|edta|whole blood|ultrasensitive)$/;

function identify(label, panel) {
  const name = key(label).replace(/^(?:\d+[.)]\s+|[*•]\s*)/, '');
  const short = name.replace(extras, '');
  if (panel === 'Urine routine') {
    if (/^(?:wbc|wbcs|white blood cells)$/.test(short)) return urineLabels.get('pus cells');
    if (short === 'sugar') return urineLabels.get('glucose');
    const test = urineLabels.get(name) ?? urineLabels.get(short);
    return test ?? (labels.get(short)?.id === 'microalb' ? labels.get(short) : null);
  }
  const urine = /\burin(?:e|ary)\b/.test(name) && (urineLabels.get(name) ?? urineLabels.get(short));
  const test = urine || labels.get(name) || labels.get(short);
  return test && (test.id !== 'microalb' || /\burin(?:e|ary)\b/.test(name)) ? test : null;
}

function otherTest(label) {
  const name = key(label);
  const known = [name, name.replace(extras, '')].some(text => labels.has(text) || urineLabels.has(text));
  const id = name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return !known && /\p{L}{2}/u.test(name) ? { id: 'other-' + id, name: label, panel: 'Other tests', system: 'other' } : null;
}

function splitLine(line, panel, others) {
  if (/[|\t]/.test(line)) {
    const [label, ...fields] = line.split(/[|\t]/).map(field => field.trim());
    const test = identify(label, panel) ?? (others ? otherTest(label) : null);
    if (test) {
      if (!fields[0] || fields[0] === '-') return null;
      return { test, fields: fields.filter(field => field && field !== '-') };
    }
  }
  const breaks = [...line.slice(0, 68).matchAll(/\s*[:=]\s*|\s+/g)];
  for (const match of breaks.reverse()) {
    const test = identify(line.slice(0, match.index), panel);
    if (test) {
      const rest = line.slice(match.index + match[0].length);
      if (!rest) return null;
      const fields = rest.split(/\s*[|\t]\s*/);
      if (fields.length > 1) return { test, fields };
      return { test, fields: splitInline(rest, test.id) };
    }
  }
  return null;
}

function splitInline(text, id) {
  const tail = [];
  const previous = text.search(/\s+(?:previous|prev|history)\b/i);
  if (previous >= 0) {
    tail.push(text.slice(previous).trim());
    text = text.slice(0, previous);
  } else {
    const dated = text.match(/\s+(\S+)\s+(\S+)$/);
    if (dated && dateOf(dated[1]) && numeric.test(dated[2])) {
      tail.push('Previous: ' + dated[0].trim());
      text = text.slice(0, dated.index);
    }
  }
  for (let i = 0; i < 2; i++) {
    const end = text.match(/\s+(\S+)$/);
    if (!end) break;
    const flag = flags.has(key(end[1])) && id !== 'smear';
    if (!flag && !dateOf(end[1])) break;
    tail.unshift(end[1]);
    text = text.slice(0, end.index);
  }
  text = text.replace(/^([HL])\s+(?=[\d.<>])(\S+)/, '$2 $1').replace(/^([\d.,]+)([HL*])(?=\s|$)/, '$1 $2');
  if (reading(text, id)) return [text, ...tail];
  const cells = perField.includes(id) && text.match(/^(\d+\s*[-–]\s*\d+)\s+(.+)$/);
  const first = cells || text.match(/^((?:[<>]=?|[≤≥])?\s*\S+)\s+(.+)$/);
  if (!first) return [text, ...tail];
  const fields = [first[1]];
  let rest = first[2];
  const beforeUnit = rest.match(/^(\S+)\s+(.+)$/);
  if (beforeUnit && flags.has(key(beforeUnit[1]))) {
    fields.push(beforeUnit[1]);
    rest = beforeUnit[2];
  }
  const token = rest.match(/^((?:[x×]\s+)?\S+)(?:\s+(.+))?$/);
  if (token && unit.test(token[1])) {
    fields.push(token[1]);
    rest = token[2];
  } else {
    const last = rest.match(/^(.+?)\s+((?:[x×]\s*)?\S+)$/);
    if (last && unit.test(last[2]) && reference(last[1], id)) {
      fields.push(last[2]);
      rest = last[1];
    }
  }
  if (rest) fields.push(rest);
  return [...fields, ...tail];
}

function parseResult(raw, panel, page, reportDate, others) {
  const line = raw.replace(/\s+/g, ' ');
  return (raw.includes('\t') && parseLine(raw, panel, page, reportDate, others)) || parseLine(line, panel, page, reportDate, others);
}

function parseLine(line, panel, page, reportDate, others) {
  const split = splitLine(line, panel, others);
  if (!split || missing.test(line)) return null;
  const { test, fields } = split;
  const current = reading(fields.shift() ?? '', test.id);
  if (!current) return null;
  const history = [];
  let flag = null, unitText = null, range = null, date = null, note = null;
  for (const [index, field] of fields.entries()) {
    const previous = field.match(/^(?:previous|prev|history)\s*:?\s*(.+)$/i);
    const dated = field.replace(/^date\s*:\s*/i, '');
    if (previous) {
      for (const item of previous[1].split(/\s*;\s*/)) {
        const parts = item.match(/^(\S+?)\s*[:=]\s*(.+)$|^(\S+)\s+(.+)$/);
        if (!parts) return null;
        const when = dateOf(parts[1] || parts[3]);
        const prior = reading(parts[2] || parts[4], test.id);
        if (!when || !prior) return null;
        history.push({ date: when, ...prior });
      }
    } else if (/^\S+\s+\S+$/.test(field) && dateOf(field.split(/\s+/)[0]) && reading(field.split(/\s+/)[1], test.id)) {
      const [when, prior] = field.split(/\s+/);
      history.push({ date: dateOf(when), ...reading(prior, test.id) });
    } else if (!date && dateOf(dated)) date = dateOf(dated);
    else if (!note && /^note:\s*\S/i.test(field)) note = field.replace(/^note:\s*/i, '');
    else if (!unitText && unit.test(field)) unitText = field;
    else if (!flag && flags.has(key(field))) flag = flags.get(key(field));
    else if (test.system === 'other' && index === 0 && field.length <= 20 && !reference(field, test.id)) unitText = field;
    else if (!range) {
      range = reference(field, test.id);
      if (!range) return null;
    } else return null;
  }
  if (wholePercent.includes(test.id) && unitText && unitText !== '%') return null;
  return {
    ...test, ...current, unit: unitText, range, flag: flag ?? compare(current, range),
    alsoAffects: secondary[test.id] ? [secondary[test.id]] : [],
    date: date ?? reportDate, page, history, note,
  };
}

function looksLikeResult(raw, panel) {
  const line = raw.replace(/\s+/g, ' ');
  const words = line.split(' ');
  const short = words.length > 1 && words.length <= 8;
  if ((short || /\d/.test(line)) && words.some((_, i) => i < 6 && identify(words.slice(0, i + 1).join(' '), panel))) return true;
  return words.some((word) => unit.test(word)) && words.some((word) => numeric.test(word));
}

export function readLine(text, { panel = null, page = 1, date = null, others = false } = {}) {
  return parseResult(text.trim(), panel, page, date, others);
}

export function amend(result, { valueText, unit, range }) {
  const current = reading(valueText.trim(), result.testId ?? result.id);
  const limits = range.trim() ? reference(range.trim(), result.testId ?? result.id) : null;
  if (!current || (range.trim() && !limits)) return null;
  const same = current.valueText === result.valueText && current.op === result.op && (limits?.text ?? '') === (result.range?.text ?? '');
  return { ...result, ...current, unit: unit.trim() || null, range: limits, flag: same ? result.flag : compare(current, limits) };
}

function pageInfo(text, index, total, unreadable) {
  const lines = text.split(/\r\n?|\n/);
  const markers = lines.map(raw => ({ raw, match: raw.trim().match(pageMarker) }))
    .filter(marker => marker.match);
  const page = markers.length === 1 && Number(markers[0].match[1]) > 0
    ? Number(markers[0].match[1]) : index + 1;
  for (const { raw, match } of markers) {
    if (markers.length !== 1 || page !== index + 1 || !Number(match[1]) || (match[2] && Number(match[2]) !== total)) {
      unreadable.push({ page, text: raw, reason: 'Page number or page total mismatch' });
    }
  }
  return { page, lines, sheet: index };
}

const pageCount = /^(?:results? on (?:this )?page|tests? on (?:this )?page|page (?:results?|tests?|count|total)|(?:results|tests))\s*[:=]\s*(\d+)$/i;
const reportCount = /^(?:total (?:results?|tests?)|report total|grand total|total)\s*[:=]\s*(\d+)$/i;
const pageMarker = /^page\s+(\d+)(?:\s*(?:of|\/)\s*(\d+))?$/i;
const dateHeader = /^(?:report date|date of report|date)\s*:\s*(.*)$/i;
const looseDate = /\b(?:report(?:ed)?(?: date| on)?|collect(?:ed|ion)(?: date| on)?)\s*:?\s*(\d\S+)/i;
const nameHeader = /^(?:patient(?: name)?|display name)\s*:\s*(.*)$/i;

export function extractReport(pages, { others = () => false } = {}) {
  if (!Array.isArray(pages) || pages.some(page => typeof page !== 'string')) {
    throw new TypeError('Expected an array of page texts');
  }
  const unreadable = [];
  const prepared = pages.map((text, index) => pageInfo(text, index, pages.length, unreadable));
  const patient = { displayName: '', reportDate: null, pages: pages.length };
  const results = [], sources = [], pageCounts = [], totals = [];
  const occurrences = new Map();
  const dates = new Set(), names = new Set(), otherDates = new Set();
  for (const { lines } of prepared) {
    for (const raw of lines) {
      const line = raw.trim();
      const date = line.match(dateHeader)?.[1];
      const name = line.match(nameHeader)?.[1];
      if (date && dateOf(date)) dates.add(dateOf(date));
      if (name && !missing.test(name)) names.add(name.split('\t')[0].trim());
      const other = line.replace(/\t/g, ' ').match(looseDate);
      if (other && dateOf(other[1])) otherDates.add(dateOf(other[1]));
    }
  }
  if (dates.size === 1) patient.reportDate = [...dates][0];
  else if (!dates.size && otherDates.size === 1) patient.reportDate = [...otherDates][0];
  if (names.size === 1) patient.displayName = [...names][0];

  for (const { page, lines, sheet } of prepared) {
    let panel = null, expected = null, countLine = null;
    const start = results.length;
    const seen = new Set();
    for (const [index, raw] of lines.entries()) {
      const line = raw.trim();
      const problem = reason => unreadable.push({ page, text: raw, reason, sheet, line: index, panel, likely: looksLikeResult(line, panel) });
      if (!line || pageMarker.test(line) || /^[-=| ]+$/.test(line)) continue;
      const date = line.match(dateHeader);
      const name = line.match(nameHeader);
      if (date || name) {
        if (date && (!patient.reportDate || dateOf(date[1]) !== patient.reportDate)) problem('Unclear report date');
        if (name && (!patient.displayName || name[1].split('\t')[0].trim() !== patient.displayName)) problem('Unclear patient label');
        continue;
      }
      const perPage = line.match(pageCount);
      const total = line.match(reportCount);
      if (perPage) {
        if (expected !== null && expected !== Number(perPage[1])) problem('Conflicting page counts');
        else {
          expected = Number(perPage[1]);
          countLine = raw;
        }
        continue;
      }
      if (total) {
        totals.push({ page, text: raw, expected: Number(total[1]) });
        continue;
      }
      const heading = key(line.replace(/^panel\s*:\s*|:$/gi, ''));
      if (headings.has(heading)) {
        panel = headings.get(heading);
        continue;
      }
      if (generalHeadings.test(heading)) {
        panel = null;
        continue;
      }
      if (panel === 'Urine routine' && urineParts.test(heading)) continue;
      if (/^(?:test(?: name)?|parameter|investigation)[\s|]+(?:result|value)\b/i.test(line)) continue;
      const fromModel = others(sheet, index);
      if (fromModel && !line.includes('\t')) {
        panel = null;
        continue;
      }
      const result = parseResult(line, panel, page, patient.reportDate, fromModel);
      if (!result) {
        problem('Unrecognised test or unclear result fields');
        continue;
      }
      const signature = JSON.stringify([line, result]);
      if (seen.has(signature)) continue;
      seen.add(signature);
      const n = (occurrences.get(result.id) ?? 0) + 1;
      occurrences.set(result.id, n);
      if (n > 1) {
        result.testId = result.id;
        result.id += '-' + n;
      }
      results.push(result);
      const expectedFlag = compare(result, result.range);
      const clash = ['low', 'normal', 'high'].includes(result.flag) && expectedFlag !== 'unclassified' && expectedFlag !== result.flag;
      sources.push({ sheet, line: index, clash: clash ? expectedFlag : null });
    }
    const count = results.length - start;
    pageCounts.push({ page, count, expected });
    if (expected !== null && count !== expected) {
      unreadable.push({ page, text: countLine, reason: 'Page count mismatch: expected ' + expected + ', found ' + count });
    }
  }
  const actual = pageCounts.reduce((sum, entry) => sum + entry.count, 0);
  for (const { page, text, expected } of totals) {
    if (expected !== actual) {
      unreadable.push({ page, text, reason: 'Report total mismatch: expected ' + expected + ', found ' + actual });
    }
  }
  const report = { patient, results };
  const errors = validateReport(report);
  if (errors.length) throw new Error(errors.join('\n'));
  return { report, unreadable, pageCounts, sources, names: [...names] };
}
