// Finds the language of each word and each message, with word lists only. Nothing here touches the page.
// "няма", "nqma" and "nyama" all get the same Bulgarian entry: "няма".
import { LATIN, LAUGHTER, URL_RX, split } from './text.js';
import * as bulgarian from './words/bulgarian.js';
import * as english from './words/english.js';
import { neutral } from './words/neutral.js';
import { others, scripts } from './words/others.js';

/* ---------- words of a message ---------- */
const TOKEN_RX = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu;
const MENTION_RX = /@[\p{L}\p{N}._]+/gu;

const cleaned = text => text.normalize('NFC').replace(URL_RX, ' ').replace(MENTION_RX, ' ').toLowerCase().replaceAll('’', "'");
export const tokens = text => cleaned(text).match(TOKEN_RX) || [];

/** The same words as tokens(), in one list for each part between punctuation marks: "Не, обичам те" has two parts. */
export const clauses = text => cleaned(text).split(/[.,!?;:…()\n"„“”]|\s[-–—]\s|\p{Extended_Pictographic}/u).map(part => part.match(TOKEN_RX) || []).filter(part => part.length);

/* ---------- word lists ---------- */
export const SUPPORTED = ['Bulgarian', 'English'];
const NEUTRAL = new Set(split(neutral));
const ENGLISH = new Set([...split(english.common), ...split(english.everyday), ...Object.values(english.topics).flatMap(split)]);
const BULGARIAN = [...new Set([...split(bulgarian.common), ...split(bulgarian.everyday), ...Object.values(bulgarian.topics).flatMap(split), ...split(bulgarian.notTopics)])].filter(w => !w.includes('-'));
const OTHERS = new Map(); // word -> languages
for (const [name, { words }] of Object.entries(others))
  for (const word of split(words)) OTHERS.set(word, [...(OTHERS.get(word) || []), name]);

const BULGARIAN_LETTERS = /^[а-ъьюяѝ]+$/; // no ы, э, ё, і, ј …
const LETTERS = Object.entries(others).filter(([, o]) => o.letters).map(([name, o]) => [name, new RegExp(`[${o.letters}]`)]);

/* ---------- Bulgarian endings ---------- */
const ENDINGS = split(`аме ате ихме ихте иха ахме ахте аха яхме яхте яха еше аше яше ала ало али ила ило или яла яло яли
  овете ове ата ята ото ето ите ията иите ият ия ам ям аш яш им иш еш ем ех ах ях ат ят ът ал ел ил ен на но ни
  а я о е и у`).sort((a, b) => b.length - a.length);
const APART = new Set(split(bulgarian.apart));
const VERB_ENDING = /^(?:[ая]|[аяие][мш]|[ая]т|[аяие]ме|[аяие]те)$/;
const stemOf = word => {
  const ending = ENDINGS.find(e => word.endsWith(e) && word.length - e.length >= 3);
  return ending ? word.slice(0, -ending.length) : word;
};
// "кафето", "жената", "часът": the word with "the" at the end.
function withArticle(word) {
  if (word.length < 3) return [];
  if (/[ео]$/.test(word)) return [`${word}то`];
  if (/[ая]$/.test(word)) return [`${word}та`];
  if (/и$/.test(word)) return [`${word}те`];
  return [`${word}а`, `${word}ът`, `${word}и`];
}

/* ---------- a tree of letters, to read Latin letters as Bulgarian ---------- */
// Trying every spelling of every word would be millions of words. Walking a tree only follows spellings that fit.
export class Tree {
  root = { next: new Map() };
  add(word, entry) {
    let node = this.root;
    for (const letter of word) {
      if (!node.next.has(letter)) node.next.set(letter, { next: new Map() });
      node = node.next.get(letter);
    }
    node.entry ??= entry;
  }
  /** All entries that can be written as this Latin word, with the letters that are left over. */
  read(latin, node = this.root, at = 0, found = []) {
    if (node.entry) found.push({ entry: node.entry, rest: latin.slice(at) });
    for (const [letter, next] of node.next)
      for (const spelling of LATIN[letter] || [])
        if (latin.startsWith(spelling, at) && (spelling || next.next.size || next.entry)) this.read(latin, next, at + spelling.length, found);
    return found;
  }
}

/* ---------- typos ---------- */
// Two words one letter apart share a word that you get by leaving one letter out.
const without = word => [word, ...Array.from(word, (_, i) => word.slice(0, i) + word.slice(i + 1))];
function typoIndex(words) {
  const index = new Map();
  for (const word of words) if (word.length >= 5) for (const key of without(word)) if (!index.has(key)) index.set(key, word);
  return index;
}
function closest(index, word) {
  if (word.length < 5) return null;
  for (const key of without(word)) {
    const found = index.get(key);
    if (found && found[0] === word[0] && Math.abs(found.length - word.length) <= 1) return found;
  }
  return null;
}
const ENGLISH_TYPOS = typoIndex(ENGLISH);

/* ---------- one word ---------- */
const NUMBER = /^\d+(?:[.,:]\d+)*$/;
const AMOUNT = /^\d+(?:st|nd|rd|th|am|pm|h|m|s|k|km|kg|cm|mm|min|gb|mb|lv|eur|usd|x|d|ч|м|г|лв|лева|км|кг|см|мин|ти|ри|ви|та|то)$/;
const SHLYOKAVICA = /^(?=.*[46])(?=(?:.*[a-z]){2})[a-z46]+$/; // 6te, 4akam, za6to
const ENGLISH_SHAPE = /(?:.{3}ing|tion|ness|ight|ould|'(?:s|re|ll|ve|t|d|m))$/;
const STRONG = 2, WEAK = 1;

/**
 * Makes a reader that remembers every word it has seen. extra: Bulgarian words from this chat that are not in the lists,
 * so "kafence" is recognised when somebody also wrote "кафенце".
 */
export function wordReader(extra = []) {
  const known = new Map(); // every Bulgarian form -> its entry
  const stems = new Map(), verbs = new Map();
  const tree = new Tree(), stemTree = new Tree(), endTree = new Tree();
  for (const word of [...BULGARIAN, ...extra]) {
    if (known.has(word)) continue;
    if (APART.has(word)) { known.set(word, word); continue; }
    // "работя" and "работиш" share an entry. Short stems only for verbs: "вино" and "вина" are different words.
    const stem = stemOf(word), verb = VERB_ENDING.test(word.slice(stem.length));
    const same = stem.length >= 4 ? stems : verb ? verbs : null;
    if (same && !same.has(stem)) same.set(stem, word);
    known.set(word, same?.get(stem) || word);
    if (word.length >= 4 && !stems.has(stem)) stems.set(stem, word);
  }
  for (const [word, entry] of [...known]) for (const form of withArticle(word)) if (!known.has(form)) known.set(form, entry);
  for (const [form, entry] of known) tree.add(form, entry);
  for (const [stem, entry] of stems) if (stem.length >= 4) stemTree.add(stem, entry);
  for (const ending of ENDINGS) endTree.add(ending, ending);
  const typos = typoIndex(known.keys());

  const readCyrillic = word => known.get(word) || (word.length >= 4 && stems.get(stemOf(word)));
  const readTypo = word => known.get(typos && closest(typos, word));
  function readLatin(word) {
    const whole = tree.read(word).find(f => !f.rest);
    if (whole) return { entry: whole.entry, strength: word.length <= 3 && !/\d/.test(word) ? WEAK : STRONG };
    const part = stemTree.read(word).find(f => f.rest && endTree.read(f.rest).some(e => !e.rest));
    if (part) return { entry: part.entry, strength: WEAK };
    return SHLYOKAVICA.test(word) || /[a-z]{2}q$/.test(word) ? { entry: null, strength: WEAK } : null;
  }

  function read(word) {
    if (NUMBER.test(word) || AMOUNT.test(word)) return { kind: 'number', langs: {} };
    if (NEUTRAL.has(word) || LAUGHTER.test(word)) return { kind: 'neutral', langs: {} };
    const langs = {};
    let entry = null, alphabet = null, typo = false;
    for (const name of OTHERS.get(word) || []) langs[name] = STRONG;
    for (const [name, letters] of LETTERS) if (letters.test(word)) langs[name] = Math.max(langs[name] || 0, STRONG);

    if (/\p{Script=Cyrillic}/u.test(word)) {
      alphabet = 'cyrillic';
      if (BULGARIAN_LETTERS.test(word)) {
        entry = readCyrillic(word) || null;
        if (!entry) { entry = readTypo(word) || null; typo = !!entry; } // only a guess
        // An unknown word in Bulgarian letters is probably Bulgarian. "ь" is only written before "о".
        if (entry) langs.Bulgarian = STRONG;
        else if (!Object.keys(langs).length && !/ь(?!о)/.test(word)) langs.Bulgarian = WEAK;
      }
    } else if (/\p{Script=Latin}/u.test(word)) {
      alphabet = 'latin';
      if (/^[a-z0-9']+$/.test(word)) {
        if (isEnglish(word)) langs.English = STRONG;
        const found = readLatin(word);
        if (found) { langs.Bulgarian = found.strength; entry = found.entry; }
        if (!Object.keys(langs).length && (ENGLISH_SHAPE.test(word) || closest(ENGLISH_TYPOS, word))) langs.English = WEAK;
      }
    } else {
      const script = Object.keys(scripts).find(name => scripts[name].test(word));
      if (script) langs[script] = STRONG;
    }
    return { kind: 'word', langs, entry, alphabet, typo };
  }

  const memory = new Map();
  return word => {
    if (memory.has(word)) return memory.get(word);
    let result = read(word);
    if (/(.)\1\1/u.test(word)) // stretched: "многооо", "goood"
      for (const times of ['$1$1', '$1']) {
        const shorter = read(word.replace(/(.)\1{2,}/gu, times));
        if (shorter.entry || shorter.kind !== 'word' || Object.values(shorter.langs).includes(STRONG)) { result = shorter; break; }
      }
    memory.set(word, result);
    return result;
  };
}

function isEnglish(word) {
  if (ENGLISH.has(word)) return true;
  const base = word.match(/^(.{3,})(?:'s|s|es|ed|ing|er|ly)$/)?.[1];
  return Boolean(base) && [base, `${base}e`, base.replace(/(.)\1$/, '$1'), base.replace(/i$/, 'y')].some(b => ENGLISH.has(b));
}

/* ---------- one message ---------- */
const MIN_KNOWN = 0.4; // below this share of recognised words, a message is "unknown"
const MIN_KNOWN_MIXED = 0.6; // mixed needs more proof, or an unsupported language looks like a mix of others
const MIN_SECOND = 0.2; // a second language needs this share for "mixed"

/**
 * Returns { label, languages, alphabet, words }.
 * label: a language name, "mixed", "unknown", or "none" when there are no words (only emoji, numbers or "haha").
 * words: [{ word, language, entry }], where language can be "unknown", "number" or "neutral".
 */
export function readMessage(text, readWord) {
  const words = tokens(text).map(word => ({ word, ...readWord(word) }));
  const real = words.filter(w => w.kind === 'word');
  for (const w of words) w.language = w.kind === 'word' ? 'unknown' : w.kind;
  if (!real.length) return result('none', [], words);

  // 1. Words that fit only one language.
  for (const w of real) if (Object.keys(w.langs).length === 1) w.language = Object.keys(w.langs)[0];
  // 2. One short Latin word can look Bulgarian by accident ("da best"). It needs company if other words are clear.
  const score = {};
  for (const w of real) if (w.language !== 'unknown') score[w.language] = (score[w.language] || 0) + w.langs[w.language];
  const [best, second] = Object.keys(score).sort((a, b) => score[b] - score[a]);
  if (second && score[second] === WEAK && score[best] >= 2 * STRONG)
    for (const w of real) if (w.language === second) w.language = w.alphabet === 'cyrillic' && best !== 'English' ? best : 'unknown';
  // 3. Words that fit several languages ("more", "sam") follow the closest clear word.
  const clear = real.map(w => w.language);
  real.forEach((w, i) => {
    const options = Object.keys(w.langs);
    if (options.length < 2) return;
    let choice = null;
    for (let far = 1; far < real.length && !choice; far++) {
      const near = [clear[i - far], clear[i + far]].filter(l => options.includes(l));
      choice = near.sort((a, b) => score[b] - score[a])[0] || null;
    }
    // No clear word that helps: the language that fits most words of the message, if there is only one.
    w.language = choice || onlyBest(options, real) || onlySupported(options) || 'unknown';
  });
  for (const w of real) if (w.language !== 'Bulgarian') w.entry = null;

  const count = {};
  for (const w of real) if (w.language !== 'unknown') count[w.language] = (count[w.language] || 0) + 1;
  const known = Object.values(count).reduce((sum, n) => sum + n, 0);
  if (known / real.length < MIN_KNOWN) return result('unknown', [], words);
  const languages = Object.keys(count).filter(l => count[l] / known >= MIN_SECOND).sort((a, b) => count[b] - count[a]);
  if (languages.length > 1 && !languages.some(l => SUPPORTED.includes(l))) { // two guesses, not a mix
    if (count[languages[0]] / real.length < MIN_KNOWN) return result('unknown', [], words);
    languages.length = 1;
  }
  if (languages.length > 1 && known / real.length < MIN_KNOWN_MIXED) return result('unknown', [], words);
  return result(languages.length > 1 ? 'mixed' : languages[0], languages, words);
}

// Still no help, like "Добре" alone: Bulgarian or English is more likely here than a language we only know by name.
function onlySupported(options) {
  const supported = options.filter(l => SUPPORTED.includes(l));
  return supported.length === 1 ? supported[0] : null;
}

function onlyBest(options, real) {
  if (real.length < 2) return null;
  const fits = options.map(l => real.filter(w => w.langs[l]).length);
  const most = Math.max(...fits);
  return fits.filter(n => n === most).length === 1 ? options[fits.indexOf(most)] : null;
}

function result(label, languages, words) {
  const bulgarian = words.filter(w => w.language === 'Bulgarian');
  const latin = bulgarian.filter(w => w.alphabet === 'latin').length;
  return { label, languages, alphabet: bulgarian.length ? (latin * 2 > bulgarian.length ? 'latin' : 'cyrillic') : null, words };
}

/** Bulgarian words that this chat uses often but the lists do not have. */
export function chatWords(texts) {
  const readWord = wordReader();
  const counts = new Map();
  for (const text of texts) for (const word of tokens(text)) {
    if (word.length < 4 || !BULGARIAN_LETTERS.test(word)) continue;
    const { entry, langs } = readWord(word);
    if (!entry && langs.Bulgarian) counts.set(word, (counts.get(word) || 0) + 1);
  }
  return [...counts].filter(([, n]) => n >= 2).map(([word]) => word);
}
