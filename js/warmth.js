// Warmth: affection, thanks, compliments, apologies, support, plans and nicknames, found with the lists in js/words/.
import { confidence, spread } from './evidence.js';
import { findPhrase, formReader, has, isNegated, phraseList, wordSet } from './phrases.js';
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
  const phrases = Object.keys(bulgarian.warmth).flatMap(kind =>
    [bulgarian, english].flatMap(l => phraseList(l.warmth[kind])).map(phrase => ({ kind, phrase })));
  const sarcasm = [bulgarian, english].flatMap(l => phraseList(l.sarcasm));
  const [praise, between, after, nicknames, before, next, my] =
    ['praiseWords', 'praiseBetween', 'afterPraise', 'nicknames', 'nicknameBefore', 'nicknameAfter', 'nicknameMy'].map(wordSet);
  const SI = new Set(['си']), YOU = new Set(['you', 'u']), YOU_ARE = new Set(['youre', 'ur']), ARE = new Set(['are', 'r', 'look']);
  const read = formReader([...phrases.flatMap(p => p.phrase), ...sarcasm.flat(), ...praise, ...between, ...after, ...nicknames, ...before, ...next, ...my, ...SI]);
  // Look up by first word, so a message is not compared with every phrase.
  const byFirst = new Map();
  for (const p of phrases) byFirst.set(p.phrase[0], [...(byFirst.get(p.phrase[0]) || []), p]);

  // "красива си", "много си сладка", "you are so sweet". Nothing important may follow: "купих си хубава рокля", "you are pretty late".
  const isPraise = part => part.some((word, i) => {
    if (!has(word, praise)) return false;
    const ends = at => at >= part.length || has(part[at], after);
    if (has(part[i + 1], SI) && ends(i + 2)) return !isNegated(part, i);
    if (!ends(i + 1)) return false;
    let start = i - 1;
    while (start >= 0 && has(part[start], between)) start--;
    if (start < 0) return false;
    if (has(part[start], SI) || has(part[start], YOU_ARE)) return !isNegated(part, start);
    return start > 0 && has(part[start], ARE) && has(part[start - 1], YOU) && !isNegated(part, start - 1);
  });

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
    const kinds = new Set();
    const emoji = emojiIn(text);
    if (emoji.some(e => HEARTS.has(e))) kinds.add('hearts');
    const parts = read(text, reading);
    let nickname = null;
    for (const part of parts) {
      for (let at = 0; at < part.length; at++) for (const form of part[at]) for (const { kind, phrase } of byFirst.get(form) || []) {
        if (kinds.has(kind) || !phrase.every((word, i) => part[at + i]?.has(word))) continue;
        if (!isNegated(part, at, CLOSE.has(kind) ? 1 : 3)) kinds.add(kind);
      }
      if (isPraise(part)) kinds.add('praise');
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
