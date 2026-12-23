const height = (word) => word.bottom - word.top;
const middle = (word) => (word.top + word.bottom) / 2;

const goodUnit = /^(?:[x×]?10\^\d{1,2}\/[µμu]?L|[pµμu]I?U\/mL)\.?$/i;

export const tidyUnit = (text) => (goodUnit.test(text) ? text.replace(/\.$/, '') : text
  .replace(/^[x×]?10[°"'*~7]?(\d)\/[pµμu]{1,2}L\.?$/i, 'x10^$1/µL')
  .replace(/^[pµμu][l1I]?[iI]?[uU]\/mL\.?$/, 'µIU/mL')
  .replace(/^Yo$/, '%').replace(/^Pg$/, 'pg')
  .replace(/^((?:[mnpµu]?g|m?mol|[mµu]?I?U|mEq)\/[dm]?L)\.$/, '$1'));

export function crossCheck(words, others) {
  const digits = (text) => text.replace(/\D/g, '');
  const dots = (text) => text.split('.').length;
  return words.map((word) => {
    if (!/\d/.test(word.text)) return word;
    const twin = others.find((other) => Math.abs(middle(other) - middle(word)) < height(word) * 0.5
      && Math.min(other.right, word.right) - Math.max(other.left, word.left) > (word.right - word.left) * 0.5);
    if (twin?.text === word.text) return word;
    const same = twin && digits(twin.text) === digits(word.text);
    return { ...word, text: same && dots(twin.text) > dots(word.text) ? twin.text : word.text, confidence: 0 };
  });
}

export function rowsOf(words) {
  const rows = [];
  for (const word of words.filter((w) => w.text.trim()).sort((a, b) => middle(a) - middle(b))) {
    const row = rows.at(-1);
    if (row && middle(word) - middle(row[0]) < Math.min(height(word), height(row[0])) * 0.45) row.push(word);
    else rows.push([word]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.left - b.left);
    let text = '';
    const cells = [];
    row.forEach((word, i) => {
      const gap = i ? (word.left - row[i - 1].right) / height(word) : 0;
      if (!i || gap > 1.2) cells.push({ left: word.left, right: word.right });
      else cells.at(-1).right = Math.max(cells.at(-1).right, word.right);
      text += (gap > 1.2 ? '\t' : gap > 0.1 ? ' ' : '') + word.text.trim();
    });
    return {
      text,
      cells,
      top: Math.min(...row.map((w) => w.top)),
      bottom: Math.max(...row.map((w) => w.bottom)),
      confidence: Math.min(...row.map((w) => w.confidence ?? 100)),
    };
  });
}

export async function pdfWords(page, viewport) {
  const [a, b, c, d, e, f] = viewport.transform;
  const { items } = await page.getTextContent();
  return items.filter((item) => item.str?.trim()).flatMap(({ str, width, transform: [p, q, r, s, x, y] }) => {
    const across = [a * p + c * q, b * p + d * q];
    if (Math.abs(across[1]) > Math.abs(across[0]) * 0.1 || across[0] < 0) return [];
    const tall = Math.hypot(a * r + c * s, b * r + d * s);
    const left = a * x + c * y + e;
    const base = b * x + d * y + f;
    return [{ text: str, left, right: left + width * viewport.scale, top: base - tall * 0.8, bottom: base + tall * 0.2 }];
  });
}
