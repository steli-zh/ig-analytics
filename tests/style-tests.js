// Checks language switching and style with invented chats. Called by tests.js.
import { findTrends } from '../js/trends.js';

const MINUTE = 60000, DAY = 24 * 60 * MINUTE;
let seed = 11;
const random = n => (seed = (seed * 16807) % 2147483647) % n;
const pick = list => list[random(list.length)];

export async function checkStyle(same) {
  // 12 equal conversations, one per day, counted by hand.
  // me: bg, bg, en (switch, follows, laughs), bg (switch, does not follow). them: en, en, bg (switch, follows).
  const chat = [];
  for (let d = 0; d < 12; d++) ([
    ['me', 'здравей, как си днес'], ['me', 'аз съм на работа'], ['them', 'I am at home today'], ['me', 'that is so funny haha'],
    ['them', 'I love my new book'], ['me', 'утре ще ти се обадя'], ['them', 'добре, чакам те утре'], ['them', 'ok'], ['me', 'ще видим later maybe'],
  ]).forEach(([who, text], i) => chat.push({ ms: Date.UTC(2026, 0, 5 + d, 12, i), who, type: 'text', text }));
  const { switching } = await findTrends(chat);
  same('Switching: switches and chances to switch', [switching.switched.n, switching.switched.of], [{ me: 24, them: 12 }, { me: 36, them: 24 }]);
  same('Switching: follows the other person', [switching.followed.n, switching.followed.of], [{ me: 12, them: 12 }, { me: 24, them: 12 }]);
  same('Switching: with a laugh', [switching.funny.n, switching.funny.usual.n], [{ me: 12, them: 0 }, { me: 0, them: 0 }]);
  same('Switching: the example is the message before and the switch', switching.switched.examples[0].map(m => m.text), ['аз съм на работа', 'that is so funny haha']);
  same('Switching: another spelling is not another language', (await findTrends(chat.map((m, i) => ({ ...m, text: i % 2 ? 'kak si dnes' : 'как си днес' })))).switching.languages, 1);

  // me says "страхотно" and 🌸, them says "bro" and laughs. Both say "лека нощ слънце", them first.
  const style = [];
  const say = (day, who, text) => style.push({ ms: Date.UTC(2026, 0, 1) + day * DAY + style.length * MINUTE, who, type: 'text', text });
  for (let d = 0; d < 20; d++) {
    say(d, 'me', d % 3 ? 'страхотно, идвам' : 'strahotno, идвам'); say(d, 'them', `bro къде си ${'ха'.repeat(2 + (d % 4))}`);
    say(d, 'me', 'купих хляб 🌸🌸'); say(d, 'them', 'купих мляко 😎');
    if (d >= 3) say(d, 'them', 'Лека нощ, слънце');
    if (d >= 10) say(d, 'me', 'лека нощ слънце');
  }
  const result = (await findTrends(style)).style;
  const names = list => list.map(x => x.text);
  same('Style: signature word, both spellings counted together', [names(result.words.me).includes('страхотно'), result.words.me.find(x => x.text === 'страхотно')?.n], [true, { me: 20, them: 0 }]);
  same('Style: signature words of the other person, any length of laughter', ['bro', 'хаха'].every(w => names(result.words.them).some(x => x.startsWith(w))), true);
  same('Style: words both use are not signatures', [...names(result.words.me), ...names(result.words.them)].includes('купих'), false);
  same('Style: signature emoji, counted once per message', result.emoji.me.map(x => [x.text, x.n.me]), [['🌸', 20]]);
  same('Style: 20 messages with emoji are not enough to be sure', result.emoji.confidence, null);
  const phrase = result.phrases.find(p => p.text === 'лека нощ слънце');
  same('Style: shared phrase, who was first and when', [phrase?.n, phrase?.firstBy, phrase && Math.floor((phrase.to - phrase.from) / DAY)], [{ me: 10, them: 17 }, 'them', 7]);
  same('Style: parts of a longer phrase are not repeated', names(result.phrases).some(t => ['лека нощ', 'нощ слънце'].includes(t)), false);

  // 6,000 messages with 3,000 random words: nothing is typical for one person.
  const noise = Array.from({ length: 6000 }, (_, i) => ({ ms: Date.UTC(2025, 0, 1) + i * 20 * MINUTE, who: random(5) < 2 ? 'me' : 'them', type: 'text',
    text: Array.from({ length: 6 }, () => `zq${random(3000).toString(26).replace(/\d/g, d => 'qrstuvwxyz'[d])}`).join(' ') }));
  const { words } = (await findTrends(noise)).style;
  same('Style: random words are not signatures', [...names(words.me), ...names(words.them)], []);

  // Two vocabularies. In "alike", them slowly takes over the words of me.
  const MINE = ['супер', 'ами', 'значи', 'добре', 'виж', 'честно', 'май', 'леко', 'бързо', 'малко'], THEIRS = ['bro', 'like', 'really', 'nice', 'cool', 'maybe', 'well', 'just', 'much', 'good'];
  const long = mix => Array.from({ length: 2400 }, (_, i) => ({ ms: Date.UTC(2025, 0, 1) + i * 60 * MINUTE, who: i % 2 ? 'me' : 'them', type: 'text',
    text: Array.from({ length: 5 }, () => pick(i % 2 || random(1000) < 1000 * mix(i / 2400) ? MINE : THEIRS)).join(' ') }));
  const alike = async mix => (await findTrends(long(mix))).style.alike;
  same('Alike: growing, falling and no change', [(await alike(x => x)).trend, (await alike(x => 1 - x)).trend, (await alike(() => 0.5)).trend], ['more', 'less', 'same']);
  const shares = (await alike(() => 0.5)).parts.map(p => p.share);
  same('Alike: the overlap is about right (50 of 100)', shares.every(s => s > 0.4 && s < 0.6), true);
  same('Alike: a small chat has not enough data', result.alike.confidence, null);
}
