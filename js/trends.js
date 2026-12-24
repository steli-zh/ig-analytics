// The deeper trends. Nothing here touches the page: it runs in a Web Worker, and tests can call it directly.
// Messages come in as [{ ms, who, type, text }], oldest first, where who is "me" or "them".
import { balanceTrends } from './balance.js';
import { changeTrends } from './changes.js';
import { confidence, spread } from './evidence.js';
import { styleTrends, styleWords } from './style.js';
import { clearLanguage, switchingTrends } from './switching.js';
import { themeReader, topicTrends } from './topics.js';
import { warmthReader, warmthTrends } from './warmth.js';
import { emojiIn } from './text.js';
import { timingTrends } from './timing.js';
import { TENSE, frictionReader, frictionTrends } from './friction.js';
import { SUPPORTED, chatWords, readMessage, wordReader } from './language.js';
import { questionReader } from './questions.js';

const MIN_MESSAGES = 30; // messages with words, both people together
const EXAMPLES = 5;
const CHUNK = 2000; // messages between two progress reports

/** onProgress gets a number from 0 to 1. Pauses after each chunk, so the page can still react without a worker. */
export async function findTrends(messages, onProgress = () => {}) {
  const pause = async part => { onProgress(part); await new Promise(done => setTimeout(done)); };
  const readWord = wordReader(chatWords(messages.map(m => m.text)));
  const isQuestion = questionReader(readWord);
  const language = languageTrends();
  const questions = [], languages = [], words = [], warm = [], hard = [], themes = [];
  const readThemes = themeReader(readWord);
  const readWarmth = warmthReader(), readFriction = frictionReader();
  // Finding languages is the slow part, so each message is read only once, for all sections.
  for (const [i, message] of messages.entries()) {
    if (i % CHUNK === 0) await pause((0.7 * i) / messages.length);
    const reading = readMessage(message.text, readWord);
    language.add(message, reading);
    questions.push(isQuestion(message.text, reading));
    languages.push(clearLanguage(reading));
    words.push(styleWords(reading));
    const known = hasWordLists(message.text, reading);
    warm.push(known ? readWarmth(message.text, reading) : null);
    themes.push(known && words.at(-1).keys.length ? readThemes(words.at(-1)) : null);
    hard.push(known ? readFriction(message.text, reading) : null);
  }
  await pause(0.7); // the rest is one long step
  const friction = frictionTrends(messages, hard, warm, questions);
  const isHard = new Set(Object.values(friction.kinds).flatMap(flags => flags.map(f => f.i)));
  return {
    changes: changeTrends(messages, warm, TENSE.flatMap(k => friction.kinds[k].map(f => f.i)), themes),
    language: language.result(),
    balance: balanceTrends(messages, questions),
    timing: timingTrends(messages),
    switching: switchingTrends(messages, languages, warm.map(isAffectionate), messages.map((_, i) => isHard.has(i))),
    style: styleTrends(messages, words),
    warmth: warmthTrends(messages, warm),
    friction,
    topics: topicTrends(messages, words, themes, readWord),
  };
}

// Messages with words or emoji, but not in a language that we only know by name.
const hasWordLists = (text, { label, words }) => (words.length > 0 || emojiIn(text).length > 0) && ['none', 'unknown', 'mixed', ...SUPPORTED].includes(label);
const isAffectionate = found => Boolean(found && !found.sarcastic && ['hearts', 'affection', 'nicknames'].some(k => found.kinds.has(k)));

/* ---------- 1. language ---------- */
function languageTrends() {
  const groups = new Map(); // group name -> { me, them, examples }
  const spellings = new Map(); // Bulgarian entry -> { cyrillic: Map, latin: Map }
  const total = { me: 0, them: 0 };
  let noWords = 0;

  const add = ({ ms, who, text }, { label, alphabet, words }) => {
    if (label === 'none') { noWords++; return; }
    total[who]++;
    const name = label === 'Bulgarian' ? `Bulgarian, ${alphabet}` : label;
    if (!groups.has(name)) groups.set(name, { name, me: 0, them: 0, examples: [] });
    const group = groups.get(name);
    group[who]++;
    group.examples.push({ ms, who, text });
    for (const { word, entry, language, alphabet: letters } of words) {
      if (language !== 'Bulgarian' || !entry) continue;
      if (!spellings.has(entry)) spellings.set(entry, { cyrillic: new Map(), latin: new Map() });
      const seen = spellings.get(entry)[letters];
      seen.set(word, (seen.get(word) || 0) + 1);
    }
  };

  const result = () => {
    const count = total.me + total.them;
    const unknown = groups.get('unknown');
    const unsure = count ? ((unknown?.me || 0) + (unknown?.them || 0)) / count : 0;
    const size = g => g.me + g.them;
    return {
      enough: count >= MIN_MESSAGES, needed: MIN_MESSAGES, count, total, noWords, unsure,
      confidence: unsure >= 0.25 ? 'low' : confidence(count, [0, 100, unsure < 0.1 ? 300 : Infinity]),
      groups: [...groups.values()].sort((a, b) => (a.name === 'unknown') - (b.name === 'unknown') || size(b) - size(a))
        .map(g => ({ ...g, examples: spread(g.examples, EXAMPLES) })),
      unsupported: [...groups.keys()].filter(name => !['mixed', 'unknown', ...SUPPORTED].includes(name) && !name.startsWith('Bulgarian')),
      bothSpellings: [...spellings].filter(([, s]) => s.cyrillic.size && s.latin.size)
        .map(([entry, s]) => ({ entry, cyrillic: byCount(s.cyrillic), latin: byCount(s.latin) }))
        .sort((a, b) => Math.min(sum(b.cyrillic), sum(b.latin)) - Math.min(sum(a.cyrillic), sum(a.latin))).slice(0, 5),
    };
  };
  return { add, result };
}

const byCount = counts => [...counts].sort((a, b) => b[1] - a[1]);
const sum = list => list.reduce((total, [, n]) => total + n, 0);
