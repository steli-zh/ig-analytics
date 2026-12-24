// Checks the Balance section with invented chats. Called by tests.js.
import { readMessage, wordReader } from '../js/language.js';
import { questionReader } from '../js/questions.js';
import { chatStats } from '../js/stats.js';
import { findTrends } from '../js/trends.js';

const QUESTIONS = ['Къде си?', 'къде си', 'kade si', 'идваш ли утре', 'idvash li utre', 'za6to ne pishesh', 'защо не пишеш', 'zashto ne pishesh', 'а ти кога ще дойдеш',
  'kvo pravish', 'как си', 'kak si', 'колко часа е', 'where are you', 'kolko struva', '4e zashto', 'are we still on for tomorrow', 'so what are you doing', 'did you eat', 'wyd', 'why not', 'Really?',
  'was machst du?', 'виж https://a.bg/x?y=1 идваш ли'];
const STATEMENTS = ['?', '😂?', 'Добре съм', 'където искаш', 'kudeto iskash', 'каквото кажеш', 'Какво хубаво време!', 'когато дойдеш', 'едва ли', 'колко си сладка',
  'https://a.bg/x?y=1', 'when I got home I slept', 'how sweet', 'what a day', 'I know what you mean', 'не знам защо', 'dobre', 'дали', ''];

export async function checkBalance(same) {
  const readWord = wordReader(), isQuestion = questionReader(readWord);
  const asks = text => isQuestion(text, readMessage(text, readWord));
  same(`Questions are found (${QUESTIONS.length})`, QUESTIONS.filter(t => !asks(t)), []);
  same(`Statements are not questions (${STATEMENTS.length})`, STATEMENTS.filter(asks), []);

  // Written as [hours since the start, who, text], with the answers counted by hand.
  const chat = list => list.map(([hour, who, text]) => ({ ms: Date.UTC(2026, 0, 5) + hour * 3600000, who, type: 'text', text }));
  const few = (await findTrends(chat([
    [0, 'me', 'hi, how are you?'], [0.1, 'them', 'good'], // me starts, reply
    [0.5, 'them', 'and you?'], [2, 'them', 'hello'], // 1.5 h later: double text
    [8, 'them', 'are you there?'], // exactly 6 h: still the same conversation, double text
    [30, 'me', 'yes'], // me starts, them ended. 29.5 h after "and you?": no reply. 22 h after "are you there?": reply
    [31, 'me', 'sorry'], // exactly 1 h: double text
    [100, 'me', 'coffee?'], [101, 'them', 'yes'], // me starts, me ended, reply
    [102, 'them', 'when?'], // double text. Last 24 hours of the chat: nobody knows
  ]))).balance;
  same('Balance: starts, ends', [few.starts.n, few.ends.n], [{ me: 3, them: 0 }, { me: 1, them: 1 }]);
  same('Balance: double texts', few.doubles.n, { me: 1, them: 3 });
  same('Balance: questions asked', few.asked.n, { me: 2, them: 3 });
  same('Balance: questions with a reply, the newest is left out', [few.replied.n, few.replied.of], [{ me: 2, them: 1 }, { me: 2, them: 2 }]);
  same('Balance: examples are the exact messages', [few.replied.examples.flat().map(m => m.text), few.doubles.examples.map(l => l.map(m => m.text))],
    [['and you?'], [['and you?', 'hello'], ['hello', 'are you there?'], ['yes', 'sorry'], ['yes', 'when?']]]);
  same('Balance: a small chat has not enough data', [few.messages, few.starts, few.replied].map(x => x.confidence), [null, null, null]);

  // A long random chat must give the same numbers as the normal stats.
  let seed = 7;
  const random = n => (seed = (seed * 16807) % 2147483647) % n;
  let ms = Date.UTC(2025, 0, 1);
  const long = Array.from({ length: 3000 }, () => ({ ms: ms += random(20) ? random(3600000) : random(40 * 3600000), who: random(3) ? 'me' : 'them', type: 'text', text: ['здравей, как си', 'ok see you', '😂'][random(3)] }));
  const { balance } = await findTrends(long);
  const stats = chatStats({ messages: long.map(m => ({ ...m, sender: m.who })) }, 'me');
  same('Balance: same messages, words and starts as the chat stats', [balance.messages.n, balance.words.n, balance.starts.n], [stats.messages, stats.wordTotal, stats.conversationStarts]);
  same('Balance: every conversation but the last has an end', balance.starts.sample - balance.ends.sample, 1);
  same('Balance: a long chat gives high confidence', [balance.messages.confidence, balance.starts.confidence], ['high', 'high']);
}
