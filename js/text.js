// Everything about text: the encoding fix, words and emoji. The word lists are in js/words/.
import { common as BULGARIAN } from './words/bulgarian.js';
import { common as ENGLISH } from './words/english.js';

/* ---------- encoding fix (from IG Export Studio) ---------- */
// Instagram saves each UTF-8 byte as its own character, so "да" arrives as "Ð´Ð°". Undo it.
const UTF8 = new TextDecoder('utf-8', { fatal: true });

export function fixText(s) {
  if (typeof s !== 'string' || !/[\u0080-\u00ff]/.test(s)) return s;
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code > 255) return s; // already normal text
    bytes[i] = code;
  }
  try { return UTF8.decode(bytes); } catch { return s; }
}

/* ---------- words ---------- */
export const URL_RX = /https?:\/\/\S+/gi;
const WORD_RX = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu;

// All words in lower case, without links.
export function wordsIn(text) {
  const clean = text.normalize('NFC').replace(URL_RX, ' ').toLowerCase().replaceAll('’', "'");
  return (clean.match(WORD_RX) || []).map(w => w.replace(/'+$/, ''));
}

/* ---------- common words, too boring to ask about ---------- */
// Bulgarian is also typed with Latin letters, in several styles ("що" = "shto", "6to", "sto").
// Make all styles from the Cyrillic list, so there is only one list to keep up to date.
export const LATIN = {
  а: ['a'], б: ['b'], в: ['v', 'w'], г: ['g'], д: ['d'], е: ['e'], ж: ['j', 'zh'], з: ['z'], и: ['i'], й: ['i', 'j', 'y'],
  к: ['k'], л: ['l'], м: ['m'], н: ['n'], о: ['o'], п: ['p'], р: ['r'], с: ['s'], т: ['t'], у: ['u', 'y'], ф: ['f'],
  х: ['h', 'x'], ц: ['c', 'ts'], ч: ['ch', '4'], ш: ['sh', '6'], щ: ['sht', '6t', 'st'], ъ: ['a', 'u', 'y'],
  ь: ['', 'i', 'y'], ю: ['yu', 'iu', 'ju', 'u'], я: ['ya', 'ia', 'ja', 'q'], ѝ: ['i'],
};
function latinSpellings(word) {
  let out = [''];
  for (const letter of word) out = out.flatMap(start => (LATIN[letter] || [letter]).map(l => start + l));
  return out;
}

export const split = list => list.trim().split(/\s+/);
const COMMON = new Set([...split(ENGLISH), ...split(BULGARIAN), ...split(BULGARIAN).flatMap(latinSpellings)]);
export const LAUGHTER = /^(?:[ах]{3,}|[ahx]{3,}|(?:хи){2,}х?|(?:hi){2,}h?|(?:хе){2,}х?|(?:he){2,}h?|(?:lo)+l+|(?:ло)+л+)$/;

export function isCommonWord(word) {
  return word.length < 3 || /^\d+$/.test(word) || COMMON.has(word) || LAUGHTER.test(word);
}

/* ---------- emoji ---------- */
// One emoji can be several characters: flags, skin tones, families joined with U+200D.
const PICTURE = '(?![©®™])\\p{Extended_Pictographic}[\\uFE0E\\uFE0F\\u{1F3FB}-\\u{1F3FF}]*[\\u{E0020}-\\u{E007F}]*';
const EMOJI_RX = new RegExp(`\\p{RI}\\p{RI}|[0-9#*]\\uFE0F?\\u20E3|${PICTURE}(?:\\u200D${PICTURE})*`, 'gu');

// ❤ and ❤️ differ only by an invisible character (U+FE0F). Remove it, so they count as one.
export function emojiIn(text) {
  return (text.match(EMOJI_RX) || []).map(e => e.replace(/[\uFE0E\uFE0F]/g, ''));
}

// Put the invisible character back for showing, or some phones draw ❤ as a small black heart.
export function showEmoji(emoji) {
  if (/^\p{Extended_Pictographic}$/u.test(emoji) && !/\p{Emoji_Presentation}/u.test(emoji)) return `${emoji}\uFE0F`;
  return emoji.replace('\u20E3', '\uFE0F\u20E3');
}
