import { validateReport } from './data/schema.js';
import { isOutside } from './results.js';

const sameUnit = (a, b) => {
  const plain = (unit) => (unit ?? '').toLowerCase().replaceAll('μ', 'µ').replace(/\s/g, '');
  return plain(a) === plain(b);
};
const isDate = (text) => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text));
const dated = (report) => ({
  ...report,
  results: report.results.map((r) => ({ ...r, date: r.date ?? report.patient.reportDate })),
});

function merge(old, added) {
  const results = [...old.results];
  for (const r of added.results) {
    const testId = r.testId ?? r.id;
    const same = results.filter((other) => (other.testId ?? other.id) === testId);
    if (same.some((other) => other.value === r.value && other.valueText === r.valueText && other.op === r.op && other.flag === r.flag
      && other.date === r.date && other.note === r.note && sameUnit(other.unit, r.unit)
      && (other.range?.text ?? '') === (r.range?.text ?? '')
      && JSON.stringify(other.history ?? []) === JSON.stringify(r.history ?? []))) continue;
    let n = 1;
    while (results.some((other) => other.id === (n > 1 ? `${testId}-${n}` : testId))) n++;
    results.push(n > 1 ? { ...r, id: `${testId}-${n}`, testId } : { ...r, id: testId });
  }
  const notes = [old.notes, added.notes].filter(Boolean).join('\n');
  const pages = old.patient.pages + added.patient.pages;
  return { ...old, patient: { ...old.patient, displayName: old.patient.displayName || added.patient.displayName, pages }, results, ...(notes ? { notes } : {}) };
}

export function addReport(reports, added) {
  const report = dated(added);
  const same = reports.find((r) => r.patient.reportDate === report.patient.reportDate);
  return (same ? reports.map((r) => (r === same ? merge(r, report) : r)) : [...reports, report])
    .sort((a, b) => a.patient.reportDate.localeCompare(b.patient.reportDate));
}

export function viewOf(reports, index) {
  const report = reports[index];
  const earlier = reports.slice(0, index).flatMap((r) => r.results);
  return {
    ...report,
    results: report.results.map((r) => {
      const past = earlier.filter((p) => p.id === r.id && sameUnit(p.unit, r.unit));
      const history = new Map([...(r.history ?? []), ...past.flatMap((p) => [...(p.history ?? []), p])]
        .filter((p) => p.date && p.date < r.date)
        .map((p) => [`${p.date} ${p.op ?? ''}${p.value}`, { date: p.date, value: p.value, valueText: p.valueText, op: p.op ?? null }]));
      return { ...r, history: [...history.values()].sort((a, b) => a.date.localeCompare(b.date)) };
    }),
  };
}

export function changesOf(reports, index) {
  const groups = { left: [], returned: [], outside: [], other: [], units: [], unmatched: [] };
  for (const now of reports[index].results) {
    const before = reports.slice(0, index).flatMap((r) => r.results).filter((p) => p.id === now.id && p.date < now.date)
      .sort((a, b) => a.date.localeCompare(b.date)).at(-1);
    if (!before) groups.unmatched.push({ now });
    else if (!sameUnit(before.unit, now.unit)) groups.units.push({ now, before });
    else if (isOutside(now) && before.flag === 'normal') groups.left.push({ now, before });
    else if (now.flag === 'normal' && isOutside(before)) groups.returned.push({ now, before });
    else if (isOutside(now) && isOutside(before)) groups.outside.push({ now, before });
    else if (now.valueText !== before.valueText || now.op !== before.op) groups.other.push({ now, before });
  }
  return groups;
}

export const saved = (reports) => JSON.stringify({ bodyAtlas: 1, reports }, null, 2);

export function openSaved(text) {
  const data = JSON.parse(text);
  const reports = data.bodyAtlas === 1 ? data.reports : [data];
  if (!Array.isArray(reports) || !reports.length) throw new Error('There are no reports in it.');
  for (const report of reports) {
    const { patient, results } = report ?? {};
    const whole = patient && Array.isArray(results) && Number.isInteger(patient.pages)
      && (report.notes === undefined || typeof report.notes === 'string')
      && results.every((r) => Array.isArray(r.alsoAffects) && (r.history ?? []).every((p) => isDate(p.date)) && (r.date == null || isDate(r.date)));
    if (!whole || validateReport(report).length) throw new Error('It isn\'t a file saved by Body Atlas, or it has been changed.');
    if (!isDate(patient.reportDate)) throw new Error('A report in it has no date.');
  }
  return reports;
}
