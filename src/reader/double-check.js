const CLEAR = 60;
const COLUMN_DRIFT = 0.05;
const letters = (text) => text.toLowerCase().replace(/[µμ]/g, 'u').replace(/[^a-z0-9%]/g, '');
const figures = (text) => (text.match(/[<>≤≥]?\s*\d[\d.,]*/g) ?? []).map((figure) => figure.replace(/[\s,]|\.$/g, ''));
const pairs = (text) => new Set([...text].slice(1).map((letter, i) => text[i] + letter));

function likeness(a, b) {
  const [first, second] = [pairs(letters(a)), pairs(letters(b))];
  const shared = [...first].filter((pair) => second.has(pair)).length;
  return (2 * shared) / (first.size + second.size || 1);
}

export const clearEnough = ({ clarity }) => clarity >= CLEAR;

const middleOf = (numbers) => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)];

function compareRow(line, row) {
  const [name, value, unit = '', range = '', , previous = ''] = line.split('\t');
  const [label, ...rest] = row.text.split('\t');
  const seen = rest.flatMap((cell, i) => figures(cell).map((figure) => ({ figure, left: row.cells[i + 1]?.left })));
  const take = (part) => {
    const wanted = figures(part);
    const start = seen.findIndex((_, i) => wanted.every((figure, n) => seen[i + n]?.figure === figure));
    return !wanted.length ? {} : start < 0 ? null : seen.splice(start, wanted.length)[0];
  };
  const rangeSeen = take(range);
  const unitSeen = take(unit) && (!unit || rest.some((cell) => [cell, cell.replace(/^[<>\d.,\s]+/, '')].some((part) => letters(part) === letters(unit))));
  const valueSeen = figures(value).length ? take(value) : rest.some((cell) => cell.trim() === value) && {};
  const earlier = previous.replace(/^Previous: /, '');
  const previousSeen = take(earlier) ?? take(earlier.split(' ').at(-1));
  const same = likeness(name, label);
  const agreed = Boolean(rangeSeen && unitSeen && valueSeen && previousSeen) && !seen.length && same >= 0.5;
  return { row, agreed, left: valueSeen?.left, score: same + (valueSeen ? 0.5 : 0) + (rangeSeen && range ? 0.5 : 0) };
}

export function doubleCheck(lines, rows) {
  const left = new Set(rows);
  const matches = lines.map((text) => {
    if (!text.includes('\t')) return null;
    const best = [...left].map((row) => compareRow(text, row)).sort((a, b) => b.score - a.score)[0];
    if (!best || best.score <= 0.6) return null;
    left.delete(best.row);
    return best;
  });
  const column = middleOf(matches.flatMap((match) => (match?.agreed && match.left !== undefined ? [match.left] : [])));
  const width = Math.max(...rows.flatMap((row) => row.cells.map((cell) => cell.right)));
  const checked = lines.map((text, i) => {
    const match = matches[i];
    if (!match) return { text, cells: [], confidence: text.includes('\t') ? 0 : 100, model: true };
    const inColumn = match.left === undefined || Math.abs(match.left - column) < width * COLUMN_DRIFT;
    return { ...match.row, text, confidence: match.agreed && inColumn ? 100 : 0, model: true };
  });
  for (const row of left) {
    const next = checked.findIndex((other) => other.top > row.top);
    checked.splice(next < 0 ? checked.length : next, 0, { ...row, confidence: 0 });
  }
  return checked;
}
