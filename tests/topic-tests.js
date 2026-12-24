// Checks the Topics section with invented chats. Called by tests.js. Dates are local, like on the page.
import { readMessage, wordReader } from '../js/language.js';
import { styleWords } from '../js/style.js';
import { periods, themeReader } from '../js/topics.js';
import { findTrends } from '../js/trends.js';

const MESSAGES = {
  Work: ['утре съм на работа', 'utre sum na rabota', 'шефът ми е луд', 'my boss called'],
  'School and exams': ['имам изпит', 'imam izpit utre', 'the exams are hard', 'домашните са ужасни'],
  Food: ['искам пица', 'iskam pica', 'having dinner now', 'какво има за вечеря', 'купих сладкиши'],
  'Films and series': ['гледах филма', 'gledah filma', 'great movies'],
  Travel: ['отиваме на морето', 'otivame na moreto', 'at the airport'],
  Pets: ['кучето спи', 'kucheto spi', 'my dog is cute'],
  none: ['как си днес', 'kak si dnes', 'where are you', 'добре съм', '2026', 'обичам те', 'лека вечер', 'много си сладка', 'ok, do posle', 'до после', 'наистина ли', 'ще разбера', 'лека нощ', 'спорим за глупости', 'моли се', 'брато какво става', 'ill be there', 'caring person'],
};
let seed = 3;
const random = n => (seed = (seed * 16807) % 2147483647) % n;

export async function checkTopics(same) {
  const readWord = wordReader(), readThemes = themeReader(readWord);
  const find = text => readThemes(styleWords(readMessage(text, readWord)));
  for (const [theme, list] of Object.entries(MESSAGES))
    same(`Topics: ${theme} (${list.length} messages)`, list.filter(t => (theme === 'none' ? find(t).size : !find(t).has(theme))), []);

  const at = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
  const count = (...dates) => { const p = periods(...dates); return [p.unit, p.list.length]; };
  same('Topics: period length follows the length of the chat',
    [count(at(2026, 1, 5), at(2026, 2, 1)), count(at(2025, 11, 20), at(2026, 3, 2)), count(at(2024, 2, 1), at(2026, 1, 1)), count(at(2021, 5, 1), at(2025, 1, 1)), count(at(2015, 5, 1), at(2025, 1, 1))],
    [['week', 4], ['month', 5], ['quarter', 9], ['half', 9], ['year', 11]]);

  // 200 days, 4 messages a day. Exams in the first half, "зубър" (in no list) in the second, food always.
  const chat = [];
  for (let d = 0; d < 200; d++) [d < 100 && d % 5 === 0 ? 'имам изпит' : 'как си днес', 'искам пица', d >= 100 && d % 5 === 0 ? 'видях зубър' : 'добре съм', 'ок да']
    .forEach((text, i) => chat.push({ ms: at(2025, 1, 1 + d) + i * 60000, who: i % 2 ? 'them' : 'me', type: 'text', text }));
  const { topics } = await findTrends(chat);
  same('Topics: biggest topic and who writes about it', [topics.themes[0].name, topics.themes[0].n], ['Food', { me: 0, them: 200 }]);
  same('Topics: faded topic', topics.faded.themes.map(t => [t.name, t.halves]), [['School and exams', [20, 0]]]);
  same('Topics: new word that is in no list', topics.appeared.words.map(w => [w.name, w.halves]), [['зубър', [0, 20]]]);
  same('Topics: a steady topic did not change', [...topics.appeared.themes, ...topics.faded.themes].some(t => t.name === 'Food'), false);
  same('Topics: months, with their biggest topic', [topics.unit, topics.periods.length, topics.periods[0].themes[0].name], ['month', 7, 'Food']);
  same('Topics: examples are from the period', topics.periods.every(p => !p.enough || p.examples.every(([m]) => m.ms >= p.from && m.ms < p.to)), true);

  const noise = Array.from({ length: 6000 }, (_, i) => ({ ms: Date.UTC(2025, 0, 1) + i * 3600000, who: i % 2 ? 'me' : 'them', type: 'text',
    text: Array.from({ length: 6 }, () => `zq${random(3000).toString(26).replace(/\d/g, d => 'qrstuvwxyz'[d])}`).join(' ') }));
  const quiet = (await findTrends(noise)).topics;
  same('Topics: random words are not topics', [quiet.appeared.words, quiet.faded.words, quiet.periods.flatMap(p => p.words || [])], [[], [], []]);
  same('Topics: a small chat has not enough data', (await findTrends(chat.slice(0, 40))).topics.enough, false);
}
