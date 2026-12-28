import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { problemsIn } from '../src/content/languages.js';

const { OLLAMA_URL = 'http://127.0.0.1:11435', MEDGEMMA_MODEL = 'medgemma2:26b' } = process.env;
const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const read = (name) => JSON.parse(readFileSync(path(name), 'utf8'));
export const LANGUAGES = {
  hi: { name: 'Hindi', words: '"lab range" = "लैब की रेंज", "clinician" = "डॉक्टर", "flag" = "निशान", "supplement" = "सप्लीमेंट"' },
  te: { name: 'Telugu', words: '"lab range" = "ల్యాబ్ పరిధి", "clinician" = "డాక్టర్", "flag" = "గుర్తు", "supplement" = "సప్లిమెంట్"' },
};

const english = read('src/content/explanations.json');
export const flatten = ({ aliases, sources, suggests, ...texts }) =>
  ({ ...texts, ...Object.fromEntries(Object.entries(suggests).map(([flag, text]) => [`suggests.${flag}`, text])) });

const RULES = (name, words) => `You write health information for patients in simple, everyday ${name}, as a kind nurse would say it.
- Translate the meaning, not word by word. Every sentence must sound natural and make sense on its own.
- Keep uncertainty: "may", "can" and "might" must stay a possibility, never a fact. "Needs" and "seek" must stay definite: never turn "needs emergency care" into "may need".
- "May signal" or "may reflect" means it can be a sign of something. It never means it causes it.
- "Losses" of a mineral means the body loses it, not harm. "Low end" means close to the lower limit of the range.
- "Few" is not "none". Keep every "not", "ask" and "urgent". Add no advice, opinion or detail.
- Use the polite form of "you". Keep test names, units and numbers. Never put English words in brackets.
- Always use these words: ${words}.`;

async function ask(system, content, keys) {
  const response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    body: JSON.stringify({
      model: MEDGEMMA_MODEL, stream: false, think: false, options: { temperature: 0, num_ctx: 8192 },
      format: { type: 'object', properties: Object.fromEntries(keys.map((key) => [key, { type: 'string' }])), required: keys },
      messages: [{ role: 'system', content: system }, { role: 'user', content }],
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!response.ok) throw new Error(`MedGemma answered with error ${response.status}`);
  return JSON.parse((await response.json()).message.content);
}

async function translate(id, source, { name, words }) {
  const keys = Object.keys(source);
  const rules = RULES(name, words);
  const draft = await ask(rules, `Lab test: ${id}. Translate each value and keep the keys.\n${JSON.stringify(source)}`, keys);
  const pairs = keys.map((key) => `${key}\nEnglish: ${source[key]}\n${name}: ${draft[key]}`).join('\n\n');
  return ask(rules, `Lab test: ${id}. Another person translated these. Compare each one with the English. If the meaning changed, a possibility became a fact, or it sounds unnatural, write a corrected ${name} sentence. Otherwise repeat it unchanged. Return every key.\n\n${pairs}`, keys);
}

if (import.meta.main) {
  const [language, ...only] = process.argv.slice(2);
  const settings = LANGUAGES[language];
  if (!settings) throw new Error('Usage: node scripts/translate.js hi|te [test ids]');
  mkdirSync(path('translations'), { recursive: true });
  const file = `translations/${language}.json`;
  const drafts = existsSync(path(file)) ? read(file) : {};
  for (const id of only.length ? only : Object.keys(english)) {
    if (drafts[id]) continue;
    const source = flatten(english[id]);
    const began = Date.now();
    drafts[id] = await translate(id, source, settings);
    writeFileSync(path(file), JSON.stringify(drafts, null, 2));
    console.log(id, `${((Date.now() - began) / 1000).toFixed(0)}s`, problemsIn(source, drafts[id], language).map((problem) => problem.join(': ')).join('; '));
  }
}
