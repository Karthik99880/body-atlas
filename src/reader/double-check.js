const CLEAR = 60;
const letters = (text) => text.toLowerCase().replace(/[µμ]/g, 'u').replace(/[^a-z0-9%]/g, '');
const figures = (text) => (text.match(/[<>≤≥]?\s*\d[\d.,]*/g) ?? []).map((figure) => figure.replace(/[\s,]|\.$/g, ''));
const pairs = (text) => new Set([...text].slice(1).map((letter, i) => text[i] + letter));

function likeness(a, b) {
  const [first, second] = [pairs(letters(a)), pairs(letters(b))];
  const shared = [...first].filter((pair) => second.has(pair)).length;
  return (2 * shared) / (first.size + second.size || 1);
}

export const clearEnough = ({ clarity }) => clarity >= CLEAR;

export function doubleCheck(lines, rows) {
  const left = new Set(rows);
  const checked = lines.map((text) => {
    const [name, value, unit = '', range = ''] = text.split('\t');
    if (value === undefined) return { text, cells: [], confidence: 100 };
    let best = null;
    for (const row of left) {
      const [label, ...rest] = row.text.split('\t');
      const seen = figures(rest.join('\t'));
      const same = likeness(name, label);
      const wanted = [value, unit, range].flatMap(figures);
      const begins = (part) => part.join() === seen.slice(0, part.length).join();
      const valueSeen = figures(value).length ? begins(figures(value)) : rest.some((cell) => cell.trim() === value);
      const unitSeen = !unit || rest.some((cell) => letters(cell) === letters(unit));
      const allSeen = valueSeen && unitSeen && begins(wanted) && (range !== '' || seen.length === wanted.length);
      const score = same + (valueSeen ? 0.5 : 0) + (allSeen ? 0.5 : 0);
      if (score > (best?.score ?? 0.6)) best = { row, score, agreed: allSeen && same >= 0.5 };
    }
    if (!best) return { text, cells: [], confidence: 0 };
    left.delete(best.row);
    return { ...best.row, text, confidence: best.agreed ? 100 : 0 };
  });
  for (const row of left) {
    const next = checked.findIndex((other) => other.top > row.top);
    checked.splice(next < 0 ? checked.length : next, 0, { ...row, confidence: 0 });
  }
  return checked;
}
