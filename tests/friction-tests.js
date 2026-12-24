// Checks the Friction section with invented messages. Called by tests.js.
import { frictionReader, tenseMoments } from '../js/friction.js';
import { readMessage, wordReader } from '../js/language.js';
import { findTrends } from '../js/trends.js';

const MESSAGES = {
  insults: ['Много си глупава', 'mnogo si tupa', 'Идиот!', 'идиот такъв', 'you idiot', 'You are so annoying', "you're pathetic", 'shut up', 'млъкни', 'mrazq te', 'Ти си пълен идиот', 'why are you so mean', 'махай се'],
  blame: ['заради теб закъсняхме', 'zaradi teb e', 'ти си виновен', 'this is your fault', 'you ruined everything'],
  absolutes: ['ти винаги закъсняваш', 'ti nikoga ne me slushash', 'You never listen', 'you always do this'],
  pressure: ['отговори ми!', 'otgovori mi', 'last chance', 'pick up the phone'],
  guilt: ['не ти пука за мен', 'ne ti puka', 'if you loved me you would come', "you don't care"],
  asking: ['с кого си', 's kogo si', 'къде беше снощи', 'who is he?', 'who are you with'],
  // Negation, about oneself or others, other meanings, and kind sentences.
  none: ['не си глупава', 'you are not stupid', 'аз съм глупава', 'I am so stupid', 'тъп филм', 'шефът е идиот', 'не е по твоя вина', "it's not your fault", 'не те мразя', "I don't hate you",
    'you always make me laugh', 'ти винаги ме разсмиваш', 'щастлива съм заради теб', 'you never know', 'никога не съм била там', 'къде си', 'кога идваш', 'последният шанс е утре',
    'мразя понеделник', 'I hate mondays', 'купих си проста рокля', 'той не му пука', 'не съм казала че си глупава', 'he told me to shut up', 'who is he playing for', 'кой е този актьор', 'усмихвам се заради теб', 'you never fail to impress', 'last chance to buy tickets'],
};

export async function checkFriction(same) {
  const readWord = wordReader(), readFriction = frictionReader();
  const find = text => readFriction(text, readMessage(text, readWord));
  for (const [kind, list] of Object.entries(MESSAGES))
    same(`Friction: ${kind} (${list.length} messages)`, list.filter(t => (kind === 'none' ? find(t).kinds.size : !find(t).kinds.has(kind))), []);
  same('Friction: signs of a joke', ['хаха идиот', 'idiot 😂', 'you are stupid jk', 'идиот'].map(t => find(t).playful), [true, true, true, false]);

  // [minutes, who, text]. Counted by hand.
  const chat = list => list.map(([minutes, who, text]) => ({ ms: Date.UTC(2026, 0, 5) + minutes * 60000, who, type: 'text', text }));
  const trends = async list => { const messages = chat(list); return { messages, ...(await findTrends(messages)).friction }; };
  const calm = Array.from({ length: 10 }, (_, i) => [200 + i, i % 2 ? 'me' : 'them', 'на работа съм']);
  const fight = [[0, 'me', 'закъсня'], [1, 'them', 'you are so annoying'], [2, 'me', 'ти винаги закъсняваш'], [60, 'them', 'shut up'], [100, 'them', 'извинявай'], ...calm];
  const f = await trends(fight);
  same('Friction: flags with the message before', [f.kinds.insults.map(x => x.list), f.kinds.absolutes.map(x => x.list)], [[[0, 1], [2, 3]], [[1, 2]]]);
  const [moment] = tenseMoments(f.messages, f.kinds, f.kindMessages);
  same('Friction: a tense moment', [moment.list, moment.kind.who, moment.kind.wait / 60000], [[1, 2, 3], 'them', 40]);
  same('Friction: back to normal after 10 messages from both', moment.calm / 60000, 148);
  same('Friction: without one flag it is no longer tense', tenseMoments(f.messages, { ...f.kinds, absolutes: [] }, f.kindMessages), []);

  const jokes = await trends([[0, 'me', 'идиот'], [1, 'them', 'хахаха'], [2, 'me', 'мразя те ❤️'], [3, 'them', 'stupid idiot 😂'], [4, 'me', 'you idiot 😂'], [600, 'me', 'млъкни'], [601, 'them', 'добре']]);
  same('Friction: jokes and hearts are left out', [jokes.kinds.insults.map(x => x.i), jokes.jokes], [[5], [[0, 1], [1, 2, 3], [3, 4]]]);

  const asks = await trends([[0, 'me', 'къде си?'], [5, 'me', 'идваш ли?'], [20, 'me', 'ще дойдеш ли?'], [300, 'me', 'ало?'], [301, 'them', 'идвам'], [302, 'me', 'кога?'], [303, 'them', 'сега'], [304, 'me', 'как си?'], [2000, 'me', 'как си?']]);
  same('Friction: asks again without a reply, 10 minutes to 24 hours later', asks.kinds.repeated.map(x => x.list), [[0, 2, 3]]);
  same('Friction: languages without word lists are left out', (await trends([[0, 'me', 'ich kann heute nicht kommen, du bist so dumm']])).of, { me: 0, them: 0 });
}
