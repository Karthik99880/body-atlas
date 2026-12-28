import hindi from '../../translations/hi.json' with { type: 'json' };
import telugu from '../../translations/te.json' with { type: 'json' };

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
export const labelIn = (language) => LANGUAGES[language]?.label;
