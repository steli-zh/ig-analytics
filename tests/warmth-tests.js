// Checks the Warmth section with invented messages. Called by tests.js.
import { readMessage, wordReader } from '../js/language.js';
import { findTrends } from '../js/trends.js';
import { warmthReader } from '../js/warmth.js';

const MESSAGES = {
  affection: ['Обичам те!', 'obi4am te', 'много те обичам', 'mnogo te obicham', 'липсваш ми', 'lipsvash mi', 'обичаммм те', 'I love you so much', 'loveee youuu', 'miss u', 'missed youu',
    'Не, обичам те', 'не знаеш колко те обичам', 'не мога без теб', "can't wait to see you"],
  thanks: ['Благодаря ти', 'blagodarq', 'мерси много', 'mersi', 'thanks!', 'thank you so much', 'не мога днес, благодаря все пак', 'tysm'],
  praise: ['Много си красива', 'mnogo si krasiva', 'сладка си', 'браво', 'You are so sweet', "you're amazing", 'ur the best', 'you look great today', 'proud of you'],
  apologies: ['извинявай', 'izvinqvai', 'съжалявам за вчера', 'не мога съжалявам', 'sorry', 'my bad'],
  support: ['Ще се справиш', 'shte se spravish', 'не се притеснявай', "don't worry", 'успех утре', 'тук съм ако искаш да поговорим', 'you got this', 'I am here for you'],
  plans: ['Хайде да ходим на кино', 'haide da hodim', 'кога ще се видим', 'wanna go out', 'see you tomorrow'],
  nicknames: ['Лека нощ, слънце', 'leka nosht slunce', 'мило, къде си', 'мило къде си', 'hey babe', 'good night, my love', 'благодаря ти скъпа'],
  // Negation, other people, other meanings, questions.
  none: ['не те обичам', 'ne te obi4am', 'никога няма да ми липсваш', "I don't love you", 'I never really loved it', 'той обича футбол', 'не съжалявам', "I'm not sorry", 'не си красива',
    'you are not funny', 'you are pretty late', 'купих си хубава рокля', 'тази рокля е скъпа', 'днес има слънце', 'я бебе плаче', 'my baby is sleeping', 'няма да се видим',
    'не искам да се видим', 'обичаш ли ме', 'как си', 'where are you', 'купих мляко', 'I love pizza'],
};

export async function checkWarmth(same) {
  const readWord = wordReader(), readWarmth = warmthReader();
  const find = text => readWarmth(text, readMessage(text, readWord));
  for (const [kind, list] of Object.entries(MESSAGES))
    same(`Warmth: ${kind} (${list.length} messages)`, list.filter(t => (kind === 'none' ? find(t).kinds.size : !find(t).kinds.has(kind))), []);
  same('Warmth: hearts', ['❤️', 'ok 😘', '😂', '💔'].map(t => find(t).kinds.has('hearts')), [true, true, false, false]);
  same('Warmth: hints of sarcasm', ['Много ти благодаря 🙄', 'yeah right, thanks', 'thanks a lot /s', 'thanks a lot', '🙄'].map(t => find(t).sarcastic), [true, true, true, false, false]);

  // 100 messages from each. me says "thanks" more in the second half, them always equally often.
  const chat = Array.from({ length: 200 }, (_, i) => ({ ms: Date.UTC(2026, 0, 1) + i * 3600000, who: i % 2 ? 'them' : 'me', type: 'text',
    text: i % 2 ? (i % 10 === 1 ? 'мерси' : 'ok, see it') : i >= 100 && i % 4 ? 'thank you babe' : 'на работа съм' }));
  chat.push({ ms: chat.at(-1).ms + 1000, who: 'me', type: 'text', text: 'thanks 🙄' }, { ms: chat.at(-1).ms + 2000, who: 'me', type: 'photo', text: '' });
  const { warmth } = await findTrends(chat);
  const { thanks, nicknames, praise } = warmth.kinds;
  same('Warmth: counts, messages without words or emoji are left out', [thanks.n, thanks.of], [{ me: 25, them: 20 }, { me: 101, them: 100 }]);
  same('Warmth: change between the halves', [thanks.change.me.trend, thanks.change.them.trend], ['more', 'same']);
  same('Warmth: nicknames by name', [nicknames.n.me, warmth.names.me], [25, [['babe', 25]]]);
  same('Warmth: too few is not enough data', praise.confidence, null);
  same('Warmth: possible sarcasm is left out and shown', [warmth.sarcastic.n, warmth.sarcastic.examples[0][0].text], [1, 'thanks 🙄']);
  same('Warmth: languages without word lists are left out', (await findTrends(chat.map(m => ({ ...m, text: 'ich kann heute nicht kommen' })))).warmth.of, { me: 0, them: 0 });
}
