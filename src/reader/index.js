import * as pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import { createWorker } from 'tesseract.js';
import decoders from '#decoders';
import { extractReport } from '../extract/index.js';
import { readWithMedGemma } from './medgemma.js';
import { evenLight } from './light.js';
import { crossCheck, pdfWords, rowsOf, tidyUnit } from './rows.js';

globalThis.pdfjsWorker = pdfWorker;

const MAX_PAGES = 40;
const SCAN_WIDTH = 2400;
const SECOND_LOOK = 1.25;
const bytesOf = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

class EmbeddedDecoders {
  async fetch({ filename }) {
    if (!decoders[filename]) throw new Error(`${filename} is not included`);
    return bytesOf(decoders[filename]);
  }
}

function canvasOf(width, height) {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(width), height: Math.ceil(height) });
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

async function pictureOf(canvas) {
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  return { blob, url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
}

let engine = null;
let onPart = () => {};

async function ocr(canvas, onProgress) {
  engine ??= createWorker('eng', 1, {
    workerPath: URL.createObjectURL(new Blob([document.getElementById('ocr-engine').textContent], { type: 'text/javascript' })),
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: ({ status, progress }) => { if (status === 'recognizing text') onPart(progress); },
  }).then(async (worker) => {
    await worker.setParameters({ tessedit_pageseg_mode: '6', user_defined_dpi: '220' });
    return worker;
  });
  const worker = await engine;
  const look = async (picture, options, scale, start) => {
    onPart = (part) => onProgress(start + part / 2);
    const { data } = await worker.recognize(picture, options, { blocks: true });
    const words = data.blocks.flatMap((block) => block.paragraphs).flatMap((part) => part.lines).flatMap((line) => line.words)
      .map(({ text, confidence, bbox }) => ({ text: tidyUnit(text), confidence, left: bbox.x0 / scale, right: bbox.x1 / scale, top: bbox.y0 / scale, bottom: bbox.y1 / scale }));
    return { words, angle: data.rotateRadians ?? 0 };
  };
  const { canvas: even, context: evenContext } = canvasOf(canvas.width, canvas.height);
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  evenLight(pixels);
  evenContext.putImageData(pixels, 0, 0);
  const first = await look(even, { rotateAuto: true }, 1, 0);
  const clarity = first.words.reduce((sum, word) => sum + word.confidence, 0) / (first.words.length || 1);
  const larger = canvasOf(canvas.width * SECOND_LOOK, canvas.height * SECOND_LOOK);
  larger.context.drawImage(even, 0, 0, larger.canvas.width, larger.canvas.height);
  const second = await look(larger.canvas, { rotateRadians: first.angle }, SECOND_LOOK, 0.5);
  const words = crossCheck(first.words, second.words);
  const { canvas: turned, context } = canvasOf(canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(first.angle);
  context.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return { rows: rowsOf(words), picture: await pictureOf(turned), scanned: true, clarity };
}

export async function closeOcr() {
  const worker = await engine?.catch(() => null);
  engine = null;
  await worker?.terminate();
}

const online = import.meta.env.MODE === 'medgemma';

const improve = (sheet, onSend, allowed) => (online ? readWithMedGemma(sheet, allowed, onSend) : sheet);

async function readPdf(file, onProgress, allowed) {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()), BinaryDataFactory: EmbeddedDecoders, wasmUrl: 'embedded/',
    useWorkerFetch: false, isEvalSupported: false, verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PAGES) throw new Error(`It has ${pdf.numPages} pages. The most this can read is ${MAX_PAGES}.`);
    const sheets = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const plain = page.getViewport({ scale: 1 });
      const report = (part) => onProgress(`Reading page ${number} of ${pdf.numPages}`, (number - 1 + part) / pdf.numPages);
      report(0);
      const { fnArray, argsArray } = await page.getOperatorList();
      const hidden = fnArray.some((code, i) => code === OPS.setTextRenderingMode && argsArray[i][0] === 3);
      const hasText = !hidden && (await page.getTextContent()).items.some((item) => item.str?.trim());
      const viewport = page.getViewport({ scale: (hasText ? 1100 : SCAN_WIDTH) / plain.width });
      const { canvas, context } = canvasOf(viewport.width, viewport.height);
      await page.render({ canvas, canvasContext: context, viewport, intent: 'print' }).promise;
      const rows = hasText ? rowsOf(await pdfWords(page, viewport)) : [];
      const pictures = fnArray.some((code) => [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject].includes(code));
      const inspect = (list) => extractReport([list.map((row) => row.text).join('\n')]);
      const text = hasText && pictures ? inspect(rows) : null;
      const scan = !hasText || (text && !text.sources.length) ? await ocr(canvas, report) : null;
      const found = scan && hasText && inspect(scan.rows);
      const likely = (read) => read.unreadable.some((u) => u.likely);
      if (scan && (!hasText || found.sources.length || (likely(found) && !likely(text)))) {
        sheets.push(await improve(scan, () => onProgress(`MedGemma is reading page ${number} of ${pdf.numPages}`, (number - 0.1) / pdf.numPages), allowed));
      } else {
        if (scan) URL.revokeObjectURL(scan.picture.url);
        sheets.push({ rows, picture: await pictureOf(canvas), scanned: false });
      }
      page.cleanup();
    }
    return sheets;
  } catch (error) {
    if (error.name === 'PasswordException') throw new Error('It is locked with a password. Save an unlocked copy and try that.');
    if (error.name === 'InvalidPDFException') throw new Error('It is damaged, or it isn\'t really a PDF.');
    throw error;
  } finally {
    await task.destroy();
  }
}

async function readImage(file, onProgress, allowed) {
  onProgress('Reading the picture', 0);
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This browser can\'t open that kind of picture. Save it as a JPG or PNG and try again.');
  });
  const scale = Math.min(3, SCAN_WIDTH / image.width);
  const { canvas, context } = canvasOf(image.width * scale, image.height * scale);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const sheet = await ocr(canvas, (part) => onProgress('Reading the picture', part));
  return [await improve(sheet, () => onProgress('MedGemma is reading the picture', 0.9), allowed)];
}

export async function readFile(file, onProgress, askFirst) {
  let answer;
  const allowed = () => (answer ??= askFirst());
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return readPdf(file, onProgress, allowed);
  if (file.type.startsWith('image/') || /\.hei[cf]$/i.test(file.name)) return readImage(file, onProgress, allowed);
  throw new Error('Choose a PDF, a picture, or a file saved by Body Atlas.');
}
