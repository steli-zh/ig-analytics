// Warmth: affection, thanks, compliments, apologies, support, plans and nicknames, found with the lists in js/words/.
import { confidence, spread } from './evidence.js';
import { findPhrase, formReader, has, kindFinder, phraseList, saidToYou, wordSet } from './phrases.js';
import { emojiIn } from './text.js';
import * as bulgarian from './words/bulgarian.js';
import * as english from './words/english.js';

export const WARM = ['hearts', 'affection', 'nicknames', 'thanks', 'praise', 'support', 'plans', 'apologies'];
const HEARTS = new Set([...'❤🧡💛💚💙💜🤎🖤🤍🩷🩵🩶💕💞💓💗💖💘💝💟❣😍🥰😘😚😙😗😽😻💋🫶🫂🤗💑💏']);
const SARCASTIC = new Set([...'🙄🙃😒']); // only a hint, nobody can be sure
// "не мога съжалявам" is still an apology: for these only the word right before counts as a negation.
const CLOSE = new Set(['thanks', 'apologies']);

/** Returns a function (text, reading from readMessage) -> { kinds: Set, nickname, sarcastic }. */
export function warmthReader() {
  const finder = kindFinder('warmth', CLOSE);
  const sarcasm = [bulgarian, english].flatMap(l => phraseList(l.sarcasm));
  const [praise, nicknames, before, next, my] =
    ['praiseWords', 'nicknames', 'nicknameBefore', 'nicknameAfter', 'nicknameMy'].map(wordSet);
  const read = formReader([...finder.words, ...sarcasm.flat(), ...praise, ...nicknames, ...before, ...next, ...my]);

  // A nickname must be used to call somebody: alone between commas, after "hi" or "thank you", or first before "where are you".
  const nicknameIn = part => {
    const at = part.findIndex(word => has(word, nicknames));
    if (at < 0) return null;
    const last = part.length - 1;
    const alone = part.every((word, i) => i === at || has(word, my));
    const called = (at === last && at > 0 && has(part[at - 1], before)) || (at === 0 && last > 0 && has(part[1], next));
    return alone || called ? [...part[at]].find(f => nicknames.has(f)) : null;
  };

  return (text, reading) => {
    const parts = read(text, reading);
    const kinds = finder.find(parts);
    const emoji = emojiIn(text);
    if (emoji.some(e => HEARTS.has(e))) kinds.add('hearts');
    let nickname = null;
    for (const part of parts) {
      if (saidToYou(part, praise)) kinds.add('praise');
      nickname ||= nicknameIn(part);
    }
    if (nickname) kinds.add('nicknames');
    const sarcastic = kinds.size > 0 && (emoji.some(e => SARCASTIC.has(e)) || /(?:^|\s)\/s\s*$/.test(text) ||
      parts.some(part => sarcasm.some(phrase => findPhrase(part, phrase) >= 0)));
    return { kinds, nickname, sarcastic };
  };
}

/* ---------- count ---------- */
const MIN_MESSAGES = 30; // from each person
const MIN_FOUND = 10;
const CLEAR_CHANGE = 2.8; // how unlikely a change must be before we call it one

/** found[i] belongs to messages[i]. It is null for messages without words or emoji, and in languages without word lists. */
export function warmthTrends(messages, found) {
  const zero = () => ({ me: 0, them: 0 });
  const of = zero(), halves = [zero(), zero()];
  const kinds = Object.fromEntries(WARM.map(k => [k, { n: zero(), halves: [zero(), zero()], where: { me: [], them: [] } }]));
  const names = { me: new Map(), them: new Map() };
  const sarcastic = [];
  const counted = messages.map((m, i) => ({ m, f: found[i] })).filter(x => x.f);

  counted.forEach(({ m, f }, i) => {
    const half = i * 2 < counted.length ? 0 : 1;
    of[m.who]++;
    halves[half][m.who]++;
    if (f.sarcastic) { sarcastic.push(m); return; }
    for (const kind of f.kinds) {
      const k = kinds[kind];
      k.n[m.who]++;
      k.halves[half][m.who]++;
      k.where[m.who].push(m);
    }
    if (f.nickname) names[m.who].set(f.nickname, (names[m.who].get(f.nickname) || 0) + 1);
  });

  const change = (k, who) => {
    const [n1, n2] = k.halves.map(h => h[who]), [of1, of2] = halves.map(h => h[who]);
    if (n1 + n2 < MIN_FOUND || !of1 || !of2) return null; // too few to compare
    const all = (n1 + n2) / (of1 + of2);
    const z = (n2 / of2 - n1 / of1) / Math.sqrt(all * (1 - all) * (1 / of1 + 1 / of2) || 1);
    return { from: n1 / of1, to: n2 / of2, trend: Math.abs(z) < CLEAR_CHANGE ? 'same' : z > 0 ? 'more' : 'less' };
  };
  return {
    enough: Math.min(of.me, of.them) >= MIN_MESSAGES, of, middle: counted[Math.ceil(counted.length / 2)]?.m.ms,
    kinds: Object.fromEntries(WARM.map(kind => {
      const k = kinds[kind], sample = k.n.me + k.n.them;
      return [kind, { n: k.n, of, sample, confidence: confidence(sample, [MIN_FOUND, 50, Infinity]), // word lists are never "high"
        change: { me: change(k, 'me'), them: change(k, 'them') },
        examples: [...spread(k.where.me, 3), ...spread(k.where.them, 3)].sort((a, b) => a.ms - b.ms).map(m => [m]) }];
    })),
    names: Object.fromEntries(['me', 'them'].map(who => [who, [...names[who]].sort((a, b) => b[1] - a[1]).slice(0, 3)])),
    sarcastic: { n: sarcastic.length, examples: spread(sarcastic, 5).map(m => [m]) },
  };
}
