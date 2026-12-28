export const SYSTEMS = ['thyroid', 'heart', 'liver', 'pancreas', 'kidneys', 'urinary', 'bones', 'blood', 'whole-body', 'other'];

export const FLAGS = ['low', 'normal', 'high', 'abnormal', 'unclassified'];

export function validateResult(r) {
  const errors = [];
  if (!r.id || !r.name) errors.push('id and name required');
  if (!SYSTEMS.includes(r.system)) errors.push(`bad system: ${r.system}`);
  if (!FLAGS.includes(r.flag)) errors.push(`bad flag: ${r.flag}`);
  if (typeof r.value !== 'number' && typeof r.value !== 'string') errors.push('value must be number or text');
  if (typeof r.value === 'number' && Number(r.valueText?.replaceAll(',', '') || NaN) !== r.value) {
    errors.push('valueText must be the printed form of value');
  }
  if (r.op && !['<', '>', '<=', '>='].includes(r.op)) errors.push(`bad op: ${r.op}`);
  if (!Number.isInteger(r.page)) errors.push('page must be an integer');
  return errors;
}

export function validateReport(report) {
  const ids = new Set();
  const errors = [];
  for (const r of report.results) {
    if (ids.has(r.id)) errors.push(`duplicate id: ${r.id}`);
    ids.add(r.id);
    errors.push(...validateResult(r).map((e) => `${r.id}: ${e}`));
  }
  return errors;
}

const EXPLANATION_TEXT = ['measures', 'higher', 'lower', 'step', 'goal', 'habits', 'supplements', 'risks', 'clinician'];

export function validateExplanations(explanations, results) {
  const errors = [];
  for (const [id, entry] of Object.entries(explanations)) {
    for (const key of EXPLANATION_TEXT) {
      if (typeof entry[key] !== 'string' || !entry[key].trim()) errors.push(`${id}: ${key} required`);
    }
    if (!Array.isArray(entry.aliases)) errors.push(`${id}: aliases must be a list`);
    if (!entry.sources?.length) errors.push(`${id}: at least one source required`);
    for (const source of entry.sources ?? []) {
      if (!source.title || !source.url?.startsWith('https://')) errors.push(`${id}: source needs a title and https url`);
    }
  }
  for (const r of results) {
    const entry = explanations[r.testId ?? r.id];
    if (!entry) errors.push(`${r.id}: no explanation`);
    else if (!entry.suggests?.[r.flag]) errors.push(`${r.id}: suggests.${r.flag} required`);
  }
  return errors;
}
