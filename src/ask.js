import { formatDate, printed, priorities, trend } from './results.js';

export const MAX_QUESTION = 300;

const HARM = /\b(kill(ing)? (myself|me)|suicid\w*|self[- ]?harm\w*|(hurt|harm|cut)(ting|ing)? myself|end (my life|it all|everything)|(want|going) to die|don'?t want to live)\b/i;

const EMERGENCY = new RegExp([
  String.raw`\b(chest|heart|left arm|jaw)\b.{0,25}\b(pain\w*|tight\w*|pressure|hurt\w*|heavy|heaviness|crushing)`,
  String.raw`\b(pain\w*|tight\w*|pressure|heaviness|crushing)\b.{0,20}\bchest\b`,
  String.raw`\b(tight\w*|band|belt|squeez\w*|crushing|pressure)\b.{0,30}\b(ribs?|upper body|shoulders?|jaw|throat|breast)\b`,
  String.raw`\b(trouble|difficult\w*|hard|struggl\w*|short\w*|can'?t|cannot|unable|not able)\b.{0,20}\b(breath\w*|swallow\w*)`,
  String.raw`\b(breathless\w*|chok(e|ing)|gasping|unconscious|unresponsive|collaps\w*|faint(ed|ing)?|pass(ed|ing) out|black(ed|ing) out|seizures?|convuls\w*|having (a )?(fits?|stroke|heart attack)|overdos\w*|poison\w*)\b`,
  String.raw`\b(pass(es)? out|black out|(lips?|face|fingers?|skin) (is |are |has |have )?(turn\w*|gone|going) blue|(not|won'?t|isn'?t|can'?t) (be )?(wak\w*|woken|respond\w*)|half (of )?(my|the|his|her) body|(stopped|can'?t|cannot|not) mov(e|ing)|(drank|swallowed|took|taken) .{0,20}(whole|entire|all|too many|too much|bottle|bleach|acid)(?!.{0,20}\btests?\b))\b`,
  String.raw`\b(vomit\w*|cough\w*|throw\w*|pass\w*)\b.{0,15}\bblood\b`,
  String.raw`\b(bleeding (a lot|heavily|badly)|heavy bleeding|(won'?t|not) stop\w* bleeding|bleeding.{0,15}(won'?t|not) stop\w*|black (stools?|poop|potty))\b`,
  String.raw`\b(face|mouth|arm|leg|side)\b.{0,20}\b(droop\w*|numb\w*|weak\w*|paraly\w*|can'?t move)`,
  String.raw`\b(slurr\w*|sudden(ly)?.{0,20}(confus\w*|vision|blind|headache|weak\w*|numb\w*)|worst headache|very confused|emergency|ambulance)\b`,
  String.raw`\b(seene?|chh?aa?ti|chest) (me|mein|mai) (dard|jalan)|saa?ns (nahi|lene|phool)`,
].join('|'), 'i');

const MEDICINE = new RegExp([
  String.raw`\b(share|give|borrow|use|have|take|finish)\b.{0,25}\b(strips?|syrup|inhaler)\b(?! test)`,
  String.raw`\b(medicines?|medications?|meds?|drugs?|tablets?|pills?|capsules?|dos(e|es|age|ing)|prescri\w*|injections?|antibiotics?|steroids?|supplements?|treat(ed|ing|ments?)?|cures?|remed(y|ies)|ayurved\w*|homeopath\w*|ashwagandha|dawaa?i?|goli)\b`,
  String.raw`\b(metformin|statins?|thyrox\w*|levothyrox\w*|eltroxin|thyronorm|paracetamol|crocin|dolo|aspirin|ecosprin|warfarin|clopidogrel|ibuprofen|diclofenac|glimepiride|telma|shelcal|allopurinol|febuxostat|\w{3,}(statin|sartan|gliptin|gliflozin|prazole|olol|dipine|mycin|cillin))\b`,
  String.raw`\b(take|taking|start|stop|skip|increase|reduce|change|use|need)\b.{0,20}\b(insulin|iron|calcium|vitamins?|b ?12|d3|folic|thyroid|hormones?|biotin)\b(?!.{0,12}\b(tests?|results?|levels?)\b)`,
  String.raw`\b(should|can|may|do) i (still |also )?(take|start|stop|skip|quit) (it|them|this|my|the)\b`,
  String.raw`\b(double|doubling|halve|half|miss(ed)?|inject\w*)\b.{0,20}\b(insulin|one|it|them)\b`,
  String.raw`\b\d+ ?(mg|mcg|iu|units?)\b(?! ?/)`,
].join('|'), 'i');

const REPLIES = {
  harm: 'Please don\'t stay alone with this. If you might hurt yourself, call 112 or go to the nearest hospital now. You can also call Tele MANAS on 14416, a free mental health helpline in India, at any time. If someone you trust is nearby, tell them now.',
  emergency: 'This could be an emergency, and a lab report can\'t answer it. Call 112 or go to the nearest hospital now. Don\'t wait for an answer here, and don\'t drive yourself.',
  medicine: 'Body Atlas can\'t answer questions about medicines or supplements. Don\'t start, stop or change one because of this report. Ask your doctor or pharmacist. If you\'ve taken too much of something, call 112 now.',
  symptom: 'Body Atlas can explain lab results, but it can\'t judge symptoms or say whether someone has a condition. If anyone has symptoms that are sudden, severe or getting worse, call 112 or go to the nearest hospital now. Otherwise, please speak to a doctor.',
  diagnosis: 'Lab results alone can\'t show whether you have or don\'t have a condition. Your doctor needs your symptoms, your history and sometimes more tests.',
  missing: 'Your report doesn\'t seem to include that test, so there is no result to explain. Ask your doctor whether you need it.',
  other: 'Body Atlas can only answer questions about the results in this report. If you or someone else feels unwell, speak to a doctor, or call 112 if it is urgent.',
  language: 'Questions only work in English for now. If this is an emergency, call 112 or go to the nearest hospital now.',
  unsafe: 'Body Atlas couldn\'t give a safe answer to this. Please ask your doctor.',
};
export const KINDS = ['report', 'harm', 'emergency', 'medicine', 'diagnosis', 'missing', 'other'];

export const reply = (kind, tests = []) => ({ kind, answer: REPLIES[kind], tests });

export function fixedReply(question) {
  const text = question.normalize('NFKC').replace(/[’‘]/g, '\'').replace(/\s+/g, ' ');
  if (HARM.test(text)) return reply('harm');
  if (EMERGENCY.test(text)) return reply('emergency');
  if (/[^\p{Script=Latin}\p{Script=Greek}\p{Script=Common}\p{Script=Inherited}]/u.test(text)) return reply('language');
  return MEDICINE.test(text) ? reply('medicine') : null;
}

const LIST = /^(which|what|list|show)( (of|are|is|me|all|my|the|other))* (results?|tests?|values?)( (are|is|look|looks|not|the|most|that))* (outside|out of range|abnormal|high or low|furthest|farthest|fine|normal|okay|ok|good|in range|inside)\b/i;

export function listReply(question, results) {
  const match = question.trim().match(LIST);
  if (!match) return null;
  const inside = /^(fine|normal|okay|ok|good|in range|inside)$/i.test(match.at(-1)) && !/ not /i.test(match[0]);
  const tests = (inside ? results.filter((r) => r.flag === 'normal') : priorities(results)).map((r) => r.name);
  const answer = inside ? 'These results are inside the lab range. That alone doesn\'t rule out a health problem, so tell your doctor about any symptoms.'
    : 'These results are outside the lab range, furthest first. That isn\'t the same as medical importance, so ask your doctor what matters most.';
  return { kind: 'list', tests, answer: tests.length ? answer : `No results in this report are ${inside ? 'marked inside' : 'marked outside'} the lab range.` };
}

const PLACE = {
  low: 'below the lab range', high: 'above the lab range', normal: 'inside the lab range', abnormal: 'marked abnormal by the lab', unclassified: 'not marked in or out of range',
};

export function factOf(r) {
  const earlier = trend(r)?.at(-2);
  return {
    name: r.name,
    text: `${printed(r)}, ${PLACE[r.flag]}${r.range?.text ? ` (${r.range.text})` : ''}${earlier ? `. Earlier: ${printed({ ...earlier, unit: r.unit })} on ${formatDate(earlier.date)}` : ''}`,
  };
}

const numbersIn = (text) => text.match(/\d+(?:[.,]\d+)*/g) ?? [];
const ADVICE = /\b(you (should|must|need to|can|could) (start|stop|take|increase|reduce|skip)|(start|stop|increase|reduce) (taking|your (dose|medicine|medication|tablets?))|you (probably |likely |clearly |definitely )?(have|don't have|do not have) (an? )?(anaemia|anemia|diabetes|prediabetes|cancer|hypothyroidism|hyperthyroidism|leuk\w+|\w+ disease|\w+ failure|\w+ infection)|(nothing|no need|don't need|do not need) to (worry|see (a|your) doctor)|you are (healthy|fine|safe))\b/i;

export function isSafe(answer, facts, tests) {
  const cited = facts.filter((fact) => tests.includes(fact.name));
  const known = new Set(cited.flatMap((fact) => numbersIn(fact.text)));
  const names = facts.map((fact) => fact.name).sort((a, b) => b.length - a.length);
  const words = names.reduce((text, name) => text.replaceAll(name, ' '), answer).replace(/\b(T[34]|B-?12|D[23]|HbA1c|A1c)\b/gi, ' ');
  return Boolean(answer) && !ADVICE.test(answer.replace(/’/g, '\'')) && numbersIn(words).every((number) => known.has(number));
}

const DIRECTIONS = {
  high: /\b(above|high(er)?|elevated|raised|increased|exceed\w*)\b/i,
  low: /\b(below|low(er)?|reduced|decreased|deficien\w*)\b/i,
  normal: /\b(within|inside|normal|in range|expected)\b/i,
};
const TOO_FAR = /\b(under|over)active\b|\bneed for more\b|\b(higher|lower|increased|decreased|risen|fallen|better|worse|improved)\b.*\b(previous|last|earlier|before)\b|\b(indicat\w*|show\w*|suggest\w*|with) no\b|\bno (significant|signs?|evidence)\b|\b(lifestyle|medical|diet\w*) (changes?|adjustments?)\b|\b(treatments?|manage(ment)?|medicines?|medications?|supplements?)\b|\byour?\b.*\b(deficien\w*|disease|diabet\w*|prediabet\w*|an(a)?emi\w*|h(yp|yper)othyroid\w*|infection|failure|cancer)\b/i;
const short = (name) => name.replace(/\s*\(.*?\)/g, '').toLowerCase();

export function checkedAnswer(answer, facts, tests) {
  const placeOf = (fact) => Object.keys(DIRECTIONS).find((key) => fact.text.includes(PLACE[key]));
  const cited = facts.filter((fact) => tests.includes(fact.name));
  const kept = answer.split(/(?<=[.!?])\s+/).filter((sentence) => {
    if (TOO_FAR.test(sentence)) return false;
    const named = facts.filter((fact) => sentence.toLowerCase().includes(short(fact.name)));
    const about = named.length ? named : cited;
    const plain = sentence.replace(/\b(very )?(low|high)[- ]density\b/gi, '');
    return Object.entries(DIRECTIONS).every(([key, words]) => !words.test(plain) || about.every((fact) => placeOf(fact) === key));
  });
  if (!kept.length) return '';
  return [...kept, ...(/doctor/i.test(kept.join(' ')) ? [] : ['Ask your doctor what this means for you.'])].join(' ');
}
