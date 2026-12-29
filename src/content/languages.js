import hindi from '../../translations/hi.json' with { type: 'json' };
import telugu from '../../translations/te.json' with { type: 'json' };
import { formatDate, printed, trend } from '../results.js';

const numbers = (text) => (text.replace(/[०-९౦-౯]/g, (digit) => digit.codePointAt(0) % 16 - 6).match(/\d+(?:\.\d+)?/g) ?? []).sort().join();

const LANGUAGES = {
  hi: {
    drafts: hindi,
    script: /\p{Script=Devanagari}/u,
    label: 'यह अनुवाद कंप्यूटर ने किया है और अभी डॉक्टर ने इसकी जांच नहीं की है। शक हो तो अंग्रेज़ी में पढ़ें या डॉक्टर से पूछें।',
    headings: {
      measures: 'यह टेस्ट क्या मापता है', suggests: 'इस रिजल्ट का क्या मतलब हो सकता है', higher: 'ज़्यादा होने पर', lower: 'कम होने पर',
      step: 'एक आसान कदम', goal: 'लैब की रेंज और आपका लक्ष्य', habits: 'आदतें', supplements: 'सप्लीमेंट के बारे में जानकारी',
      risks: 'जोखिम और सावधानियां', clinician: 'डॉक्टर से कब बात करें',
    },
    doctor: {
      locale: 'hi-IN-u-nu-latn',
      order: 'यह सूची लैब की रेंज से दूरी के हिसाब से है। इसका मतलब यह नहीं कि ऊपर वाला रिजल्ट ज़्यादा गंभीर है, इसलिए डॉक्टर से पूछें कि सबसे ज़रूरी क्या है।',
      title: 'आपके डॉक्टर के लिए',
      count: (n) => `${n} रिजल्ट के बारे में पूछें`,
      print: 'प्रिंट करें या PDF सेव करें (अंग्रेज़ी में)',
      heading: 'सामान्य सवाल',
      general: [
        'क्या इनमें से कुछ रिजल्ट एक-दूसरे से जुड़े हो सकते हैं?',
        'क्या मेरे लक्ष्य लैब की रेंज से अलग होने चाहिए?',
        'क्या मेरी दवाओं, सप्लीमेंट या हाल की बीमारी का इन रिजल्ट पर असर पड़ा हो सकता है?',
        'मुझे कौन से टेस्ट दोबारा कराने चाहिए, और कब?',
      ],
      notes: 'आपके अपने सवाल या नोट्स, हर लाइन में एक',
      range: (text) => ` (लैब की रेंज ${text})`,
      low: 'जो लैब की रेंज से कम है', high: 'जो लैब की रेंज से ज़्यादा है', abnormal: 'जिसे लैब ने असामान्य बताया है',
      ask: (name, value, state) => `मेरा ${name} रिजल्ट ${value} है, ${state}। इसका क्या कारण हो सकता है, और क्या यह टेस्ट दोबारा कराना चाहिए?`,
      before: (value, date) => ` ${date} को यह ${value} था। क्या यह बदलाव मायने रखता है?`,
      unclassified: (name, value) => `मेरे ${name} रिजल्ट में "${value}" लिखा है, लेकिन यह नहीं बताया गया कि यह रेंज के अंदर है या बाहर। मेरे लिए इसका क्या मतलब है?`,
    },
  },
  te: {
    drafts: telugu,
    script: /\p{Script=Telugu}/u,
    label: 'ఈ అనువాదాన్ని కంప్యూటర్ చేసింది, దీన్ని ఇంకా డాక్టర్ పరిశీలించలేదు. సందేహం ఉంటే ఇంగ్లీష్‌లో చదవండి లేదా డాక్టర్‌ను అడగండి.',
    headings: {
      measures: 'ఈ టెస్ట్ ఏమి కొలుస్తుంది', suggests: 'ఈ ఫలితం దేన్ని సూచించవచ్చు', higher: 'ఎక్కువగా ఉంటే', lower: 'తక్కువగా ఉంటే',
      step: 'మీరు చేయగల ఒక పని', goal: 'ల్యాబ్ పరిధి మరియు మీ లక్ష్యం', habits: 'అలవాట్లు', supplements: 'సప్లిమెంట్ల గురించి ఆధారాలు',
      risks: 'ప్రమాదాలు మరియు జాగ్రత్తలు', clinician: 'డాక్టర్‌తో ఎప్పుడు మాట్లాడాలి',
    },
    doctor: {
      locale: 'te-IN-u-nu-latn',
      order: 'ఈ జాబితా ల్యాబ్ పరిధి నుంచి ఉన్న దూరం ప్రకారం ఉంది. పైన ఉన్న ఫలితం ఎక్కువ తీవ్రమైనదని దీని అర్థం కాదు, కాబట్టి ఏది ముఖ్యమో డాక్టర్‌ను అడగండి.',
      title: 'మీ డాక్టర్ కోసం',
      count: (n) => `${n} ఫలితాల గురించి అడగండి`,
      print: 'ప్రింట్ చేయండి లేదా PDF గా సేవ్ చేయండి (ఇంగ్లీష్‌లో)',
      heading: 'సాధారణ ప్రశ్నలు',
      general: [
        'ఈ ఫలితాల్లో కొన్నింటికి ఒకదానితో ఒకటి సంబంధం ఉండవచ్చా?',
        'నా లక్ష్యాలు ల్యాబ్ పరిధుల కంటే వేరుగా ఉండాలా?',
        'నా మందులు, సప్లిమెంట్లు లేదా ఇటీవలి అనారోగ్యం ఈ ఫలితాలపై ప్రభావం చూపి ఉండవచ్చా?',
        'నేను ఏ టెస్టులు మళ్లీ చేయించుకోవాలి, ఎప్పుడు?',
      ],
      notes: 'మీ సొంత ప్రశ్నలు లేదా నోట్స్, ఒక్కో లైన్‌లో ఒకటి',
      range: (text) => ` (ల్యాబ్ పరిధి ${text})`,
      low: 'ఇది ల్యాబ్ పరిధి కంటే తక్కువగా ఉంది', high: 'ఇది ల్యాబ్ పరిధి కంటే ఎక్కువగా ఉంది', abnormal: 'దీన్ని ల్యాబ్ అసాధారణంగా గుర్తించింది',
      ask: (name, value, state) => `నా ${name} ఫలితం ${value}, ${state}. దీనికి కారణం ఏమై ఉండవచ్చు, ఈ టెస్ట్ మళ్లీ చేయించుకోవాలా?`,
      before: (value, date) => ` ఇంతకు ముందు ఇది ${value} (${date.replace(',', '')}). ఈ మార్పు ముఖ్యమైనదా?`,
      unclassified: (name, value) => `నా ${name} ఫలితం "${value}" అని ఉంది, కానీ అది పరిధిలో ఉందో లేదో చెప్పలేదు. నాకు దీని అర్థం ఏమిటి?`,
    },
  },
};

export function problemsIn(source, draft, language) {
  const { script } = LANGUAGES[language];
  return Object.entries(source).flatMap(([key, text]) => {
    const own = draft?.[key]?.trim() ?? '';
    if (!script.test(own)) return [[key, 'not translated']];
    if (numbers(text) !== numbers(own)) return [[key, 'numbers differ']];
    return own.length < text.length * 0.4 ? [[key, 'much shorter than the English']] : [];
  });
}

export function translated(id, key, english, language) {
  const text = LANGUAGES[language]?.drafts[id]?.[key];
  return text && !problemsIn({ [key]: english }, { [key]: text }, language).length ? text : null;
}

export const headingIn = (language, key) => LANGUAGES[language]?.headings[key.split('.')[0]];
export const doctorIn = (language) => LANGUAGES[language]?.doctor;

export function questionIn(language, r) {
  const words = doctorIn(language);
  if (!words) return null;
  if (r.flag === 'unclassified') return words.unclassified(r.name, printed(r));
  const previous = trend(r)?.at(-2);
  const range = r.range?.text ? words.range(r.range.text) : '';
  return words.ask(r.name, printed(r) + range, words[r.flag])
    + (previous ? words.before(printed(previous), formatDate(previous.date, words.locale)) : '');
}

export const labelIn = (language) => LANGUAGES[language]?.label;
