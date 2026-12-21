export const SYSTEMS = ['blood', 'heart', 'liver', 'kidneys', 'pancreas', 'thyroid', 'bones', 'urinary', 'whole-body'];

export const FLAGS = ['low', 'normal', 'high', 'abnormal', 'unclassified'];

export function validateResult(r) {
  const errors = [];
  if (!r.id || !r.name) errors.push('id and name required');
  if (!SYSTEMS.includes(r.system)) errors.push(`bad system: ${r.system}`);
  if (!FLAGS.includes(r.flag)) errors.push(`bad flag: ${r.flag}`);
  if (typeof r.value !== 'number' && typeof r.value !== 'string') errors.push('value must be number or text');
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
