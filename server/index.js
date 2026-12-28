import { createServer } from 'node:http';

const { OLLAMA_URL = 'http://127.0.0.1:11435', MEDGEMMA_MODEL = 'medgemma2:26b', PORT = 8787 } = process.env;
const MAX_BYTES = 15 * 1024 * 1024;
const WAIT = 180_000;

const PROMPT = `Copy the lab results table in this picture into JSON.
Add one row for each printed test, from top to bottom.
Copy every number, decimal point, sign, unit and range exactly as printed.
"section" is the heading above the test, and "flag" is a printed marker such as H or L.
Use an empty string for anything that is blank or that you can't read clearly. Never guess, calculate or correct a value.
"date" is the printed report date. Leave out patient names, and add no comments or medical advice.`;

const text = { type: 'string' };
const COLUMNS = ['name', 'value', 'unit', 'range', 'flag'];
const ROW = ['section', ...COLUMNS];
const FORMAT = {
  type: 'object',
  properties: {
    date: text,
    rows: { type: 'array', items: { type: 'object', properties: Object.fromEntries(ROW.map((name) => [name, text])), required: ROW } },
  },
  required: ['date', 'rows'],
};

class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const clean = (cell) => (typeof cell === 'string' ? cell.replace(/\s+/g, ' ').trim() : '');

export function linesOf({ date, rows }) {
  if (!Array.isArray(rows)) throw new Refusal(502, 'MedGemma sent an answer that could not be used.');
  const lines = clean(date) ? [`Report Date: ${clean(date)}`] : [];
  let section = '';
  for (const row of rows) {
    const heading = clean(row?.section);
    if (heading && heading !== section) lines.push(section = heading);
    if (clean(row?.name)) lines.push(COLUMNS.map((column) => clean(row[column])).join('\t'));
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
    if (request.method !== 'POST' || request.url !== '/read') throw new Refusal(404, 'Not found.');
    send(200, { lines: await readPage(await imageFrom(request), url) });
  } catch (error) {
    send(error.status ?? 500, { error: error.status ? error.message : 'Something went wrong.' });
  }
});

if (import.meta.main) {
  createApp().listen(PORT, '127.0.0.1', () => console.log(`Reader on http://127.0.0.1:${PORT}/read, using ${MEDGEMMA_MODEL}`));
}
