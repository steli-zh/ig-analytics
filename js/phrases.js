// Finds phrases from the word lists in a message, in Cyrillic or Latin letters, and skips the negated ones.
import { Tree, clauses } from './language.js';
import { split } from './text.js';
import * as bulgarian from './words/bulgarian.js';
import * as english from './words/english.js';

const both = name => [bulgarian[name], english[name]];
export const wordSet = name => new Set(both(name).flatMap(split));
export const phraseList = text => text.split(',').map(p => split(p)).filter(p => p[0]);

const NEGATORS = wordSet('negators'), STOPS = wordSet('negationStops');
const BETWEEN = wordSet('praiseBetween'), AFTER = wordSet('afterPraise');
const SI = new Set(['си']), YOU = new Set(['you', 'u']), YOU_ARE = new Set(['youre', 'ur']), ARE = new Set(['are', 'r', 'look']), WHY = new Set(['why']);

/**
 * words: every word that will be compared later. Returns a function (text, reading) that gives the parts of a message
 * between punctuation. Each part is a list of words, and each word a Set of the ways to read it: "nqma" is also "няма".
 */
export function formReader(words) {
  const tree = new Tree();
  for (const word of [...words, ...NEGATORS, ...STOPS, ...BETWEEN, ...AFTER, ...SI]) if (/^\p{Script=Cyrillic}+$/u.test(word)) tree.add(word, word);
  const memory = new Map();
  const forms = (word, isEnglish) => {
    const key = `${isEnglish ? 'e' : ''} ${word}`;
    if (!memory.has(key)) {
      const plain = word.replaceAll("'", '');
      // "обичаммм", "soooo", "youu": also try with two and with one letter.
      const all = new Set([plain, plain.replace(/(.)\1{2,}/gu, '$1$1'), plain.replace(/(.)\1{2,}/gu, '$1'), plain.replace(/(.)\1+$/u, '$1')]);
      if (!isEnglish) for (const form of [...all]) if (/^[a-z0-9]+$/.test(form)) for (const f of tree.read(form)) if (!f.rest) all.add(f.entry);
      memory.set(key, all);
    }
    return memory.get(key);
  };
  return (text, { words: read }) => {
    let i = 0;
    return clauses(text).map(part => part.map(word => forms(word, read[i++]?.language === 'English')));
  };
}

/** Where the phrase starts in this part, or -1. */
export function findPhrase(part, phrase) {
  for (let at = 0; at + phrase.length <= part.length; at++) if (phrase.every((word, i) => part[at + i].has(word))) return at;
  return -1;
}

/** Is there a "не", "няма", "not" up to "far" words before? "не знаеш колко те обичам" is not negated: "колко" starts a new thought. */
export function isNegated(part, at, far = 3) {
  for (let i = at - 1; i >= Math.max(0, at - far); i--) {
    if (has(part[i], STOPS)) return false;
    if (has(part[i], NEGATORS)) return true;
  }
  return false;
}
export const has = (forms, set) => { for (const f of forms || []) if (set.has(f)) return true; return false; };

/**
 * Looks for all phrases of a list like "warmth" at once. close: kinds where only the word right before can negate.
 * find(parts) gives the kinds in a message.
 */
export function kindFinder(name, close = new Set()) {
  const phrases = Object.keys(bulgarian[name]).flatMap(kind =>
    both(name).flatMap(lists => phraseList(lists[kind])).map(words => ({
      kind, last: words.at(-1).endsWith('!'), phrase: words.map(w => w.replace('!', '')),
    })));
  // Look up by first word, so a message is not compared with every phrase.
  const byFirst = new Map();
  for (const p of phrases) byFirst.set(p.phrase[0], [...(byFirst.get(p.phrase[0]) || []), p]);
  return {
    words: phrases.flatMap(p => p.phrase),
    find(parts) {
      const kinds = new Set();
      for (const part of parts) for (let at = 0; at < part.length; at++) for (const form of part[at]) for (const { kind, phrase, last } of byFirst.get(form) || []) {
        if (last && at + phrase.length < part.length) continue;
        if (kinds.has(kind) || !phrase.every((word, i) => part[at + i]?.has(word))) continue;
        if (!isNegated(part, at, close.has(kind) ? 1 : 3)) kinds.add(kind);
      }
      return kinds;
    },
  };
}

/**
 * Is one of these words said about "you"? "красива си", "много си сладка", "you are so sweet".
 * Nothing important may follow: "купих си хубава рокля", "you are pretty late".
 */
export const saidToYou = (part, words) => part.some((word, i) => {
  if (!has(word, words)) return false;
  const ends = at => at >= part.length || has(part[at], AFTER);
  if (has(part[i + 1], SI) && ends(i + 2)) return !isNegated(part, i);
  if (!ends(i + 1)) return false;
  let start = i - 1;
  while (start >= 0 && has(part[start], BETWEEN)) start--;
  if (start < 0) return false;
  if (start > 1 && has(part[start], YOU) && has(part[start - 1], ARE) && has(part[start - 2], WHY)) return true; // "why are you so mean"
  if (has(part[start], SI) || has(part[start], YOU_ARE)) return !isNegated(part, start);
  return start > 0 && has(part[start], ARE) && has(part[start - 1], YOU) && !isNegated(part, start - 1);
});
