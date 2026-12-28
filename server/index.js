import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const { OLLAMA_URL = 'http://127.0.0.1:11435', MEDGEMMA_MODEL = 'medgemma2:26b', PORT = 8787 } = process.env;
const PAGE = new URL('../dist/BodyAtlasMedGemma.html', import.meta.url);
const MAX_BYTES = 15 * 1024 * 1024;
const WAIT = 180_000;

const PROMPT = `Copy the lab results table in this picture into JSON.
Add one row for each printed test, from top to bottom.
Copy every number, decimal point, sign, unit and range exactly as printed.
"section" is the heading above the test, and "flag" is a printed marker such as H or L.
"value" is the current result. "previous" is an earlier result, with its date if one is printed beside it. "previousDate" is the date at the top of an earlier results column.
Use an empty string for anything that is blank or that you can't read clearly. Never guess, calculate or correct a value.
"date" is the printed report date. Leave out patient names, and add no comments or medical advice.`;

const text = { type: 'string' };
const COLUMNS = ['name', 'value', 'unit', 'range', 'flag'];
const ROW = ['section', ...COLUMNS, 'previous'];
const DATE = /\b\d{1,4}[-/.](?:\d\d?|[a-z]{3})[-/.]\d{2,4}\b/i;
const FORMAT = {
  type: 'object',
  properties: {
    date: text,
    previousDate: text,
    rows: { type: 'array', items: { type: 'object', properties: Object.fromEntries(ROW.map((name) => [name, text])), required: ROW } },
  },
  required: ['date', 'previousDate', 'rows'],
};

class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const clean = (cell) => (typeof cell === 'string' ? cell.replace(/\s+/g, ' ').trim() : '');

function earlier(cell, heading) {
  const previous = clean(cell);
  const date = clean(heading).match(DATE)?.[0];
  if (!/[\p{L}\p{N}]/u.test(previous)) return '';
  return DATE.test(previous) ? `Previous: ${previous}` : date ? `Previous: ${date} ${previous}` : '';
}

export function linesOf({ date, previousDate, rows }) {
  if (!Array.isArray(rows)) throw new Refusal(502, 'MedGemma sent an answer that could not be used.');
  const lines = clean(date) ? [`Report Date: ${clean(date)}`] : [];
  let section = '';
  for (const row of rows) {
    const heading = clean(row?.section);
    if (heading && heading !== section) lines.push(section = heading);
    if (clean(row?.name)) lines.push([...COLUMNS.map((column) => clean(row[column])), earlier(row.previous, previousDate)].join('\t').trimEnd());
  }
  return lines;
}

export async function readPage(image, url = OLLAMA_URL) {
  const response = await fetch(`${url}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MEDGEMMA_MODEL,
      messages: [{ role: 'user', content: PROMPT, images: [image.toString('base64')] }],
      format: FORMAT,
      stream: false,
      think: false,
      options: { temperature: 0, num_ctx: 8192 },
    }),
    signal: AbortSignal.timeout(WAIT),
  }).catch((error) => {
    throw error.name === 'TimeoutError' ? new Refusal(504, 'MedGemma took too long.') : new Refusal(502, 'MedGemma could not be reached.');
  });
  if (!response.ok) throw new Refusal(502, `MedGemma answered with error ${response.status}.`);
  const answer = await response.json();
  if (answer.done_reason === 'length') throw new Refusal(502, 'The page was too long for MedGemma to finish.');
  try {
    return linesOf(JSON.parse(answer.message.content));
  } catch {
    throw new Refusal(502, 'MedGemma sent an answer that could not be used.');
  }
}

async function imageFrom(request) {
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > MAX_BYTES) throw new Refusal(413, 'The picture is larger than 15 MB.');
    parts.push(part);
  }
  const image = Buffer.concat(parts);
  const start = image.toString('hex', 0, 8);
  if (!start.startsWith('ffd8ff') && start !== '89504e470d0a1a0a') throw new Refusal(415, 'Send a JPG or PNG picture.');
  return image;
}

export const createApp = (url) => createServer(async (request, response) => {
  const send = (status, body) => response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
  try {
    const { origin, host } = request.headers;
    if (origin && !origin.endsWith(`//${host}`)) throw new Refusal(403, 'Open the page from this server.');
    if (request.method === 'GET' && request.url === '/') {
      const page = await readFile(PAGE).catch(() => { throw new Refusal(404, 'Run npm run build:medgemma first.'); });
      return response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Frame-Options': 'SAMEORIGIN' }).end(page);
    }
    if (request.method !== 'POST' || request.url !== '/read') throw new Refusal(404, 'Not found.');
    send(200, { lines: await readPage(await imageFrom(request), url) });
  } catch (error) {
    send(error.status ?? 500, { error: error.status ? error.message : 'Something went wrong.' });
  }
});

if (import.meta.main) {
  createApp().listen(PORT, '127.0.0.1', () => console.log(`Body Atlas with ${MEDGEMMA_MODEL}: http://127.0.0.1:${PORT}`));
}
