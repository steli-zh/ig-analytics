// Checks language detection with invented messages. Called by tests.js.
import { readMessage, tokens, wordReader } from '../js/language.js';
import { findTrends } from '../js/trends.js';

// Expected label, then messages with that label.
const MESSAGES = {
  'Bulgarian cyrillic': ['Как си днес?', 'Ще дойдеш ли утре на кафе', 'не ми се говори с теб', 'Благодаря ти много, спаси ме!',
    'многооо те обичам', 'Къде си, чакам те пред киното', 'Няма да мога, на работа съм', 'извинявай, забравих', 'Блгодаря ти', 'Добре'],
  'Bulgarian latin': ['kak si', 'shte doidesh li utre', '6te hodim li na kino', '4akam te ot 1 4as', 'nqma da moga dnes', 'nyama problem',
    'obi4am te mnogo', 'kude si', 'zashto ne mi pishesh', 'za6to ne otgovarq6', 'blagodarq ti', 'leka nosht', 'mnogooo si sladka', 'dobre'],
  English: ['How are you today?', 'I will be home in 10 minutes', "don't forget the milk", 'sooo tired today', 'more of the same',
    'see you at 6', 'I love you so much', 'that was the best movie ever', 'thank yuo so much', 'you should have told me', 'no way, that is crazy'],
  mixed: ['Ще ти пратя screenshot от the meeting', 'I told you, не искам да говоря', 'see you utre na kafe'],
  unknown: ['ik wil je morgen zien', 'zzkr brmf plkt', 'jag vill gå hem nu'],
  none: ['😂😂😂', '2026', 'hahaha', '👍 ok', 'https://example.com/hello', '@some.user', '18:30'],
  German: ['Ich kann heute nicht kommen, wir sehen uns morgen', 'was machst du heute'],
  Spanish: ['hola, ¿cómo estás? yo muy bien gracias'],
  Russian: ['Привет, что ты сейчас делаешь?', 'я тебя очень люблю'],
  Greek: ['καλημέρα τι κάνεις'],
};

// Written after the detector, to see how it does on messages it was not tuned on. It had 45 of 49 right at first.
const UNSEEN = {
  'Bulgarian cyrillic': ['Прибра ли се вече?', 'Утре имам изпит по математика, стискай палци', 'Ти сериозно ли говориш', 'Купи хляб и мляко на връщане',
    'Не съм ти казала нищо такова', 'Лека нощ, сънувай ангелчета', 'ох, пак вали', 'Сестра ми се омъжва през юни', 'айде стига бе', 'Не разбирам защо винаги аз съм виновна'],
  'Bulgarian latin': ['pribra li se', 'ne znam kvo da pravq', 'haide utre v 8', 'iskam da spq', 'mai 6te vali dovechera', 'ti luda li si', 'ujasno me boli glavata',
    'mn mi lipsvash', 'ela u nas', 'kvo stava brat', 'nz ne mi se zanimava', 'jiv li si', 'vchera beshe super yako', 'az veche trugvam'],
  English: ['Can you pick me up from the airport?', 'lol I totally forgot about it', 'ur so mean', 'what are we having for dinner', 'My sister got engaged!!',
    'idk maybe later', 'He never listens to me', 'nah I am good', 'running late, be there soon', 'so proud of you'],
  mixed: ['ok but защо не ми каза', 'имам deadline утре, call me later', 'that party beshe mnogo yako', 'ne moga sorry I have work'],
  German: ['Bist du schon zu Hause?', 'Ja, ich bin sehr müde'], French: ['tu fais quoi ce soir', 'je suis au travail'],
  Turkish: ['nasılsın canım, bugün ne yapıyorsun'], Italian: ['ciao, come stai? io tutto bene grazie'],
  Russian: ['Ты где? Я уже дома', 'Спокойной ночи, целую'], unknown: ['vad gör du ikväll', 'kom je ook naar het feest', 'hva skjer i kveld'],
};

export async function checkTrends(same) {
  const chat = [];
  const say = (who, text, times) => { for (let i = 0; i < times; i++) chat.push({ ms: Date.UTC(2026, 0, 1 + chat.length), who, text }); };
  say('me', 'няма да дойда', 20); say('me', 'nqma da doida', 10); say('them', 'I love you', 15); say('them', 'ich kann nicht kommen', 5); say('them', '😂', 7); say('me', '', 3);
  const { language } = await findTrends(chat);
  same('Trends: messages per language and person', language.groups.map(g => [g.name, g.me, g.them]),
    [['Bulgarian, cyrillic', 20, 0], ['English', 0, 15], ['Bulgarian, latin', 10, 0], ['German', 0, 5]]);
  same('Trends: messages without words are left out', [language.count, language.noWords], [50, 10]);
  same('Trends: unsupported languages are named', language.unsupported, ['German']);
  same('Trends: both spellings are joined', language.bothSpellings.find(s => s.entry === 'няма'), { entry: 'няма', cyrillic: [['няма', 20]], latin: [['nqma', 10]] });
  same('Trends: examples are real messages from the whole chat', language.groups[0].examples.map(m => chat.indexOf(chat.find(c => c.ms === m.ms && c.text === m.text))), [0, 5, 10, 14, 19]);
  same('Trends: a small chat gives "not enough data"', (await findTrends(chat.slice(0, 29))).language.enough, false);
}

export function checkLanguage(same) {
  const read = wordReader();
  const label = text => {
    const m = readMessage(text, read);
    return m.label === 'Bulgarian' ? `Bulgarian ${m.alphabet}` : m.label;
  };
  for (const [expected, list] of Object.entries(MESSAGES))
    same(`Language: ${expected} (${list.length} messages)`, list.map(t => [t, label(t)]), list.map(t => [t, expected]));

  const unseen = Object.entries(UNSEEN).flatMap(([expected, list]) => list.map(t => [t, expected, label(t)]));
  const wrong = unseen.filter(([, expected, found]) => found !== expected);
  same(`Language: ${unseen.length - wrong.length} of ${unseen.length} new messages are right, all of them in Bulgarian and English`,
    [wrong.length <= 3, wrong.filter(([, expected]) => /Bulgarian|English|mixed/.test(expected))], [true, []]);

  const entry = word => read(word).entry;
  same('Bulgarian: both spellings give one entry',
    [['няма', 'nqma', 'nyama', 'niama'], ['ще', 'shte', '6te'], ['чакам', 'chakam', '4akam'], ['защо', 'zashto', 'za6to']].map(l => [...new Set(l.map(entry))]),
    [['няма'], ['ще'], ['чакам'], ['защо']]);
  same('Bulgarian: endings lead to the same entry', ['кафето', 'kafeto', 'жената', 'jenata', 'работиш', 'rabotish'].map(entry),
    ['кафе', 'кафе', 'жена', 'жена', entry('работя'), entry('работя')]);
  same('Numbers stay numbers', ['4', '6', '16', '2026', '6pm', '4th', '10лв', '6ч'].map(w => read(w).kind), Array(8).fill('number'));

  const languages = text => readMessage(text, read).words.map(w => w.language);
  same('Words: "more" follows the words around it', [languages('one more time')[1], languages('na more sme')[1]], ['English', 'Bulgarian']);
  same('Words: mixed message, word by word', languages('I told you не искам'), ['English', 'English', 'English', 'Bulgarian', 'Bulgarian']);
  same('English words get no Bulgarian entry', readMessage('one more time', read).words.map(w => w.entry), [null, null, null]);
  same('One short word is not enough for "mixed"', label('abe this is so funny'), 'English');
  same('Words from the chat itself are learned', wordReader(['баничка'])('bani4ka').entry, 'баничка');
  same('Tokens: any alphabet, no links or mentions', tokens('Здравей, @ani! виж https://a.bg don’t 6te'), ['здравей', 'виж', "don't", '6te']);
}
