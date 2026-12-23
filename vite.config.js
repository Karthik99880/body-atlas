import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { privateFolder } from './scripts/private-folder.js';
import { validateExplanations, validateReport } from './src/data/schema.js';

const path = (name) => fileURLToPath(new URL(name, import.meta.url));

function oneFile() {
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
      page.source = html;
      page.fileName = 'BodyAtlas.html';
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
    if (errors.length) throw new Error(errors.join('\n'));
  }
  return {
    resolve: { alias: { '#report': report, '#portrait': portrait || path('src/assets/avatar.svg') } },
    build: { assetsInlineLimit: () => true, outDir: own ? privateFolder : 'dist', emptyOutDir: false, chunkSizeWarningLimit: 3000, modulePreload: false },
    plugins: [oneFile()],
  };
});
