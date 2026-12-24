// Decides if a message asks something. Many people leave out the "?", so common ways to start a question count too.
import { tokens } from './language.js';
import { URL_RX, split } from './text.js';
import * as bulgarian from './words/bulgarian.js';
import * as english from './words/english.js';

const QUESTION_MARK = /[?？؟]/;
const phrases = text => text.split(',').map(p => p.trim().split(/\s+/)).filter(p => p[0]);

/** readWord comes from wordReader() in language.js. Returns a function (text, reading from readMessage) -> true or false. */
export function questionReader(readWord) {
  // Bulgarian is compared by entry, so "защо" also finds "zashto" and "za6to".
  const entry = word => readWord(word).entry || word;
  const starts = [...phrases(bulgarian.questionStarts).map(p => p.map(entry)), ...phrases(english.questionStarts)];
  const before = new Set([...split(bulgarian.beforeQuestion).map(entry), ...split(english.beforeQuestion)]);
  const [li, unlikely] = ['ли', 'едва'].map(entry);

  return (text, { words }) => {
    const clean = text.replace(URL_RX, ' ');
    if (QUESTION_MARK.test(clean)) return tokens(clean).length > 0; // a lone "?" is not a new question
    if (/!\s*$/.test(clean)) return false; // "Какво хубаво време!"
    const list = words.map(w => (w.language === 'Bulgarian' && w.entry) || w.word);
    if (words.some((w, i) => w.language === 'Bulgarian' && list[i] === li && list[i - 1] !== unlikely)) return true;
    let first = 0;
    while (first < list.length - 1 && before.has(list[first])) first++;
    // "където", "каквото", "което" start a statement. They share an entry with the question word. ("zashto" is "защо".)
    if (/.то$|(?<!sh|6)to$/.test(words[first]?.word || '')) return false;
    return starts.some(p => p.every((word, i) => list[first + i] === word));
  };
}
