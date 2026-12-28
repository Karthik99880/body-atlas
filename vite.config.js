import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { privateFolder } from './scripts/private-folder.js';
import { validateExplanations, validateReport } from './src/data/schema.js';

const path = (name) => fileURLToPath(new URL(name, import.meta.url));

const policy = (connect) => [
  "default-src 'none'", "script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:", "style-src 'unsafe-inline'",
  "img-src data: blob:", 'font-src data: blob:', 'worker-src blob:', `connect-src ${connect}`, "form-action 'none'", "base-uri 'none'",
].join('; ');

function embeddedReaders() {
  const part = (name) => readFileSync(path(`node_modules/${name}`));
  const language = part('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz').toString('base64');
  const code = [
    `self.fetch = async () => new Response(Uint8Array.from(atob('${language}'), (c) => c.charCodeAt(0)));`,
    part('tesseract.js-core/tesseract-core-simd-lstm.wasm.js'),
    part('tesseract.js/dist/worker.min.js'),
  ].join('\n').replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
  const decoders = Object.fromEntries(['jbig2.wasm', 'openjpeg.wasm'].map((name) => [name, part(`pdfjs-dist/wasm/${name}`).toString('base64')]));
  return {
    name: 'embedded-readers',
    resolveId: (id) => (id === '#decoders' ? '\0decoders' : null),
    load: (id) => (id === '\0decoders' ? `export default ${JSON.stringify(decoders)}` : null),
    transformIndexHtml: () => [{ tag: 'script', attrs: { type: 'text/plain', id: 'ocr-engine' }, children: code, injectTo: 'body' }],
  };
}

function oneFile(online) {
  return {
    name: 'one-file',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html'];
      let html = page.source;
      for (const [file, item] of Object.entries(bundle)) {
        if (file === 'index.html') continue;
        const found = file.replaceAll('.', '\\.');
        if (file.endsWith('.js')) {
          const code = item.code.replaceAll('</script', '<\\/script');
          html = html.replace(new RegExp(`<script[^>]*${found}[^>]*></script>`), '')
            .replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
        } else if (file.endsWith('.css')) {
          html = html.replace(new RegExp(`<link[^>]*${found}[^>]*>`), () => `<style>${item.source}</style>`);
        } else {
          throw new Error(`${file} was not embedded`);
        }
        delete bundle[file];
      }
      page.source = html.replace('<head>', () => `<head>\n  <meta http-equiv="Content-Security-Policy" content="${policy(online ? "'self'" : "'none'")}">`);
      page.fileName = online ? 'BodyAtlasMedGemma.html' : 'BodyAtlas.html';
    },
  };
}

export default defineConfig(({ mode }) => {
  const own = mode === 'private';
  const report = own ? join(privateFolder, 'report.json') : path('src/data/sample-report.json');
  const portrait = own && ['jpg', 'jpeg', 'png', 'webp'].map((type) => join(privateFolder, `portrait.${type}`)).find(existsSync);
  if (own) {
    if (!existsSync(report)) throw new Error(`${report} is missing. Run npm run extract first.`);
    const data = JSON.parse(readFileSync(report, 'utf8'));
    const explanations = JSON.parse(readFileSync(path('src/content/explanations.json'), 'utf8'));
    const errors = [...validateReport(data), ...validateExplanations(explanations, data.results)];
    if (!data.patient.reportDate) errors.push('reportDate is missing from report.json. Add it, for example "2026-11-02".');
    if (errors.length) throw new Error(errors.join('\n'));
  }
  return {
    resolve: { alias: { '#report': report, '#portrait': portrait || path('src/assets/avatar.svg') } },
    build: { assetsInlineLimit: () => true, outDir: own ? privateFolder : 'dist', emptyOutDir: false, chunkSizeWarningLimit: 3000, modulePreload: false },
    plugins: [embeddedReaders(), oneFile(mode === 'medgemma')],
  };
});
