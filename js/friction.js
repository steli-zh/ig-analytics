// Friction: messages that can feel hard, found with the lists in js/words/. It describes messages, never people.
// Jokes and warm messages are left out, and the page shows an innocent explanation and a "Not relevant" button.
import { formReader, has, kindFinder, saidToYou, wordSet } from './phrases.js';
import { LAUGHTER, emojiIn } from './text.js';

export const HARD = ['insults', 'blame', 'absolutes', 'pressure', 'guilt', 'asking', 'repeated'];
const MINUTE = 60000, HOUR = 60 * MINUTE;
const PLAYFUL_EMOJI = new Set([...'😂🤣😹😆😅😜😝🤪😛😉😏🤭']);
const WARM = ['hearts', 'affection', 'nicknames', 'praise', 'thanks'];

/** Returns a function (text, reading) -> { kinds: Set, playful }. */
export function frictionReader() {
  const finder = kindFinder('friction');
  const [insults, nouns, together, kind, playful, reported] = ['insultWords', 'insultNouns', 'insultWith', 'kindWords', 'playful', 'reported'].map(wordSet);
  const read = formReader([...finder.words, ...insults, ...nouns, ...together, ...kind, ...playful, ...reported]);
  // "идиот!", "you idiot": the whole message is about the person it is sent to.
  const isCalled = parts => parts.length === 1 && parts[0].some(w => has(w, nouns)) && parts[0].every(w => has(w, nouns) || has(w, together));

  return (text, reading) => {
    // "he told me to shut up", "не съм казала, че си глупава": somebody else's words, or not said at all.
    const all = read(text, reading);
    const parts = all.some(part => part.some(w => has(w, reported))) ? [] : all;
    const kinds = finder.find(parts);
    if (isCalled(parts) || parts.some(part => saidToYou(part, insults))) kinds.add('insults');
    // "you always make me laugh", "щастлива съм заради теб".
    if (kinds.size && parts.some(part => part.some(w => has(w, kind)))) for (const k of ['blame', 'absolutes']) kinds.delete(k);
    return { kinds, playful: laughs(text) || all.some(part => part.some(w => has(w, playful))) };
  };
}
const laughs = text => emojiIn(text).some(e => PLAYFUL_EMOJI.has(e)) || text.toLowerCase().split(/[^\p{L}]+/u).some(w => LAUGHTER.test(w));

/* ---------- all messages ---------- */
const CONTEXT = HOUR; // show the message before, if it is not older
const ASK_AGAIN = [10 * MINUTE, 24 * HOUR];

/**
 * found[i] and warm[i] belong to messages[i] and are null in languages without word lists. questions[i]: does it ask something?
 * The result has places in the list of messages, so the page can leave some out and count again.
 */
export function frictionTrends(messages, found, warm, questions) {
  const kinds = Object.fromEntries(HARD.map(k => [k, []]));
  const of = { me: 0, them: 0 };
  const jokes = [], kindMessages = [];
  const reading = i => found[i];

  messages.forEach((m, i) => {
    const f = reading(i);
    if (!f) return;
    of[m.who]++;
    const isWarm = !warm[i].sarcastic && WARM.some(k => warm[i].kinds.has(k));
    if (!f.kinds.size) {
      if (isWarm || warm[i].kinds.has('apologies')) kindMessages.push(i);
      return;
    }
    const list = i && messages[i - 1].who !== m.who && m.ms - messages[i - 1].ms <= CONTEXT ? [i - 1, i] : [i];
    // A laugh as the answer is the best sign of a joke.
    let next = i + 1;
    while (messages[next]?.who === m.who) next++;
    const laughedAt = messages[next] && messages[next].ms - m.ms <= HOUR && reading(next)?.playful && !reading(next).kinds.size;
    if (f.playful || isWarm || laughedAt) { jokes.push(laughedAt ? [...list, next] : list); return; }
    for (const kind of f.kinds) kinds[kind].push({ i, who: m.who, list });
  });

  // Questions again without a reply, 10 minutes to 24 hours after the one before.
  let run = [];
  const close = () => { if (run.length > 1) kinds.repeated.push({ i: run[0], who: messages[run[0]].who, list: run }); run = []; };
  messages.forEach((m, i) => {
    if (run.length && messages[run[0]].who !== m.who) close();
    if (!questions[i] || !found[i]) return;
    const wait = run.length ? m.ms - messages[run.at(-1)].ms : 0;
    if (run.length && wait > ASK_AGAIN[1]) close();
    if (!run.length || wait >= ASK_AGAIN[0]) run.push(i);
  });
  close();
  return { of, kinds, jokes, kindMessages };
}

/* ---------- tense moments ---------- */
export const TENSE = ['insults', 'blame', 'absolutes', 'pressure', 'guilt'];
const TOGETHER = 2 * HOUR; // hard messages closer than this belong to one moment
const MIN_HARD = 3;
const CALM = 10; // messages in a row, from both people, without a hard one

/** kinds: only the flags that still count. The page calls this again after "Not relevant". */
export function tenseMoments(messages, kinds, kindMessages) {
  const hard = [...new Set(TENSE.flatMap(k => kinds[k].map(f => f.i)))].sort((a, b) => a - b);
  const isHard = new Set(hard);
  const groups = [];
  for (const i of hard) {
    const last = groups.at(-1);
    if (last && messages[i].ms - messages[last.at(-1)].ms <= TOGETHER) last.push(i);
    else groups.push([i]);
  }
  return groups.filter(g => g.length >= MIN_HARD).map(list => {
    const end = list.at(-1);
    let calm = null, row = 0, people = new Set();
    for (let i = end + 1; i < messages.length && calm === null; i++) {
      if (isHard.has(i)) { row = 0; people = new Set(); continue; }
      row++;
      people.add(messages[i].who);
      if (row >= CALM && people.size === 2) calm = messages[i].ms - messages[end].ms;
    }
    const kind = kindMessages.find(i => i > end);
    return { list, calm, kind: kind === undefined ? null : { i: kind, who: messages[kind].who, wait: messages[kind].ms - messages[end].ms } };
  });
}
