// Finds phrases from the word lists in a message, in Cyrillic or Latin letters, and skips the negated ones.
import { Tree, clauses } from './language.js';
import { split } from './text.js';
import * as bulgarian from './words/bulgarian.js';
import * as english from './words/english.js';

const both = name => [bulgarian[name], english[name]];
export const wordSet = name => new Set(both(name).flatMap(split));
export const phraseList = text => text.split(',').map(p => split(p)).filter(p => p[0]);

const NEGATORS = wordSet('negators'), STOPS = wordSet('negationStops');

/**
 * words: every word that will be compared later. Returns a function (text, reading) that gives the parts of a message
 * between punctuation. Each part is a list of words, and each word a Set of the ways to read it: "nqma" is also "няма".
 */
export function formReader(words) {
  const tree = new Tree();
  for (const word of [...words, ...NEGATORS, ...STOPS]) if (/^\p{Script=Cyrillic}+$/u.test(word)) tree.add(word, word);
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
