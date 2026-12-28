export const isOutside = (r) => ['low', 'high', 'abnormal'].includes(r.flag);

export const printed = (r) =>
  [r.op, r.valueText ?? r.value, r.unit].filter((part) => part != null).join(' ');

export const formatDate = (iso, locale = 'en-GB') =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });

export function rangeMarker(r) {
  const low = r.range?.low ?? null;
  const high = r.range?.high ?? null;
  if (typeof r.value !== 'number' || r.op || (low === null && high === null)) return null;
  const from = low ?? Math.min(0, r.value);
  const to = high ?? Math.max(r.value, low) * 1.25;
  const pad = (to - from || 1) * 0.3;
  const start = Math.min(from, r.value) - (low === null ? 0 : pad);
  const end = Math.max(to, r.value) + (high === null ? 0 : pad);
  const percent = (n) => ((n - start) / (end - start)) * 100;
  return {
    bandStart: percent(from),
    bandEnd: high === null ? 100 : percent(to),
    value: percent(r.value),
  };
}

export function trend(r) {
  const points = [...(r.history ?? []), { date: r.date, value: r.value, valueText: r.valueText, op: r.op }]
    .filter((p) => typeof p.value === 'number')
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  return points.length > 1 && typeof r.value === 'number' ? points : null;
}

export function distanceOutside(r) {
  const low = r.range?.low ?? null;
  const high = r.range?.high ?? null;
  if (typeof r.value !== 'number') return 0;
  const width = (low !== null && high !== null ? high - low : high ?? low) || 1;
  if (high !== null && r.value > high) return (r.value - high) / width;
  if (low !== null && r.value < low) return (low - r.value) / width;
  return 0;
}

export const priorities = (results) =>
  results.filter(isOutside).sort((a, b) => distanceOutside(b) - distanceOutside(a));

export function questionFor(r) {
  if (r.flag === 'unclassified') {
    return `My ${r.name} result was reported as "${printed(r)}" with no in-range or out-of-range flag. What does it mean for me?`;
  }
  const where = { low: 'below', high: 'above' }[r.flag];
  const range = r.range?.text ? ` (lab range ${r.range.text})` : '';
  const state = where ? `${where} the lab range` : 'marked abnormal';
  const previous = trend(r)?.at(-2);
  const change = previous
    ? ` It was ${printed(previous)} on ${formatDate(previous.date)}. Does that change matter?`
    : '';
  return `My ${r.name} result was ${printed(r)}${range}, ${state}. What could explain this, and does it need a repeat test?${change}`;
}

export function storyOf(results) {
  const outside = priorities(results);
  const inside = results.filter((r) => r.flag === 'normal').length;
  const unclassified = results.length - inside - outside.length;
  const count = (n) => `${n} ${n === 1 ? 'result is' : 'results are'}`;
  const parts = [];
  if (inside) parts.push(`${count(inside)} inside the lab range.`);
  for (const r of outside.slice(0, 3)) {
    const where = { low: 'below the lab range', high: 'above the lab range' }[r.flag] ?? 'marked abnormal by the lab';
    parts.push(`${r.name} was ${printed(r)}, ${where}.`);
  }
  if (outside.length > 3) parts.push(`${count(outside.length - 3)} also outside the lab range.`);
  if (unclassified) parts.push(`${count(unclassified)} not classified.`);
  return parts.join(' ');
}

const FILTERS = {
  all: () => true,
  outside: isOutside,
  normal: (r) => r.flag === 'normal',
  unclassified: (r) => r.flag === 'unclassified',
};

export function search(results, { query = '', filter = 'all', aliases = () => [] } = {}) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return results.filter((r) => {
    const text = [r.name, r.panel, r.system, ...aliases(r)].join(' ').toLowerCase();
    return FILTERS[filter](r) && words.every((word) => text.includes(word));
  });
}
