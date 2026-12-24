// Topics: themes from the lists in js/words/, and words that stand out in one period. By week, month, quarter, half-year or year.
import { confidence, spread } from './evidence.js';
import { isCommonWord, split } from './text.js';
import * as bulgarian from './words/bulgarian.js';
import * as english from './words/english.js';

const DAY = 24 * 3600 * 1000;
const PEOPLE = ['me', 'them'];
const MIN_MESSAGES = 30; // in a period
const MIN_FOUND = 10;
const MIN_Z = 3, TIMES_MORE = 3;

/* ---------- themes ---------- */
/** Returns a function: words of a message (from styleWords) -> Set of themes. readWord comes from wordReader(). */
export function themeReader(readWord) {
  const themes = new Map();
  for (const [lists, language] of [[bulgarian, 'Bulgarian'], [english, 'English']])
    for (const [theme, list] of Object.entries(lists.topics)) for (const word of split(list)) {
      const key = (language === 'Bulgarian' && readWord(word).entry) || word;
      themes.set(key, new Set([...(themes.get(key) || []), theme]));
    }
  const memory = new Map(), notThemes = new Set(split(english.notTopics));
  const themesOf = key => {
    if (!memory.has(key)) memory.set(key, themes.get(key) || (/^[a-z']+$/.test(key) && !notThemes.has(key) && baseForms(key).map(b => themes.get(b)).find(Boolean)) || null);
    return memory.get(key);
  };
  // A word that is only a guess ("после" looks like a typo of "полет") has no theme.
  return ({ keys, raw }) => new Set(keys.flatMap((key, i) => (key !== raw[i] && readWord(raw[i]).typo ? [] : [...(themesOf(key) || [])])));
}
const baseForms = word => {
  const base = word.replace(/'s$/, '');
  return [base, base.replace(/s$/, ''), base.replace(/es$/, ''), base.replace(/ies$/, 'y'), base.replace(/ing$/, ''), base.replace(/ing$/, 'e'), base.replace(/ed$/, '')];
};

/* ---------- periods ---------- */
/** Calendar periods, so that there are not too many: { unit, list: [{ from, to }] }, "to" not included. */
export function periods(first, last) {
  const start = new Date(first), end = new Date(last);
  const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1;
  const [unit, size] = last - first <= 70 * DAY ? ['week', 0] : months <= 12 ? ['month', 1] : months <= 36 ? ['quarter', 3] : months <= 72 ? ['half', 6] : ['year', 12];
  const list = [];
  const at = n => (size ? new Date(start.getFullYear(), Math.floor(start.getMonth() / size) * size + n * size, 1)
    : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7 * n)).getTime();
  for (let n = 0; at(n) <= last; n++) list.push({ from: at(n), to: at(n + 1) });
  return { unit, list };
}

/* ---------- all of it ---------- */
/**
 * words[i] ({ keys, raw } from styleWords) and themes[i] (Set) belong to messages[i].
 * themes[i] is null for messages without words and in languages without word lists.
 */
export function topicTrends(messages, words, themes, readWord) {
  const counted = messages.flatMap((m, i) => (themes[i] ? [{ m, i }] : []));
  if (counted.length < 2 * MIN_MESSAGES) return { enough: false, count: counted.length, needed: 2 * MIN_MESSAGES };
  const { unit, list } = periods(counted[0].m.ms, counted.at(-1).m.ms);
  const half = counted.length / 2;
  const sent = { me: 0, them: 0 }, inPeriod = list.map(() => 0), inHalf = [0, 0];
  const themeCounts = new Map(), wordCounts = new Map();
  const boring = boringWords(readWord);

  let p = 0;
  counted.forEach(({ m, i }, n) => {
    while (m.ms >= list[p].to) p++;
    const h = n < half ? 0 : 1;
    sent[m.who]++; inPeriod[p]++; inHalf[h]++;
    const day = Math.floor(m.ms / DAY);
    const count = (counts, key) => {
      if (!counts.has(key)) counts.set(key, { me: 0, them: 0, periods: list.map(() => 0), halves: [0, 0], days: [0, 0], lastDay: [null, null], where: [] });
      const c = counts.get(key);
      c[m.who]++; c.periods[p]++; c.halves[h]++;
      if (c.lastDay[h] !== day) { c.days[h]++; c.lastDay[h] = day; }
      c.where.push(i);
    };
    for (const theme of themes[i]) count(themeCounts, theme);
    for (const key of new Set(words[i].keys)) if (!boring(key)) count(wordCounts, key);
  });

  const all = c => c.me + c.them;
  const show = places => places.map(i => [messages[i]]);
  const shown = key => { // the way it is written most
    const forms = new Map();
    for (const i of wordCounts.get(key).where) words[i].keys.forEach((k, at) => { if (k === key) forms.set(words[i].raw[at], (forms.get(words[i].raw[at]) || 0) + 1); });
    return [...forms].sort((a, b) => b[1] - a[1])[0][0];
  };
  // With thousands of words, some stand out only by chance. The more words, the stricter.
  const strict = tested => Math.max(MIN_Z, Math.sqrt(2 * Math.log(Math.max(1, tested))));
  const often = [...wordCounts].filter(([, c]) => all(c) >= 5);
  const wordZ = strict(often.length * list.length);

  /* new and faded: the first half of the messages against the second half */
  const changed = (counts, from, to, minZ, name) => [...counts].flatMap(([key, c]) => {
    const [few, many] = [c.halves[from], c.halves[to]];
    if (many < MIN_FOUND || c.days[to] < 3 || many / inHalf[to] < (TIMES_MORE * few) / inHalf[from]) return [];
    const z = score(many, all(c), inHalf[to] / counted.length);
    return z < minZ ? [] : [{ name: name(key), key, z, halves: c.halves, first: messages[c.where[0]].ms, last: messages[c.where.at(-1)].ms,
      confidence: confidence(many, [MIN_FOUND, 30, Infinity]), examples: show(spread(c.where, 3)) }];
  }).sort((a, b) => b.z - a.z).slice(0, 5);
  const both = (from, to) => ({ themes: changed(themeCounts, from, to, MIN_Z, k => k), words: changed(new Map(often), from, to, strict(often.length), shown) });

  return {
    enough: true, count: counted.length, unit, half: counted[Math.ceil(half)].m.ms,
    themes: [...themeCounts].filter(([, c]) => all(c) >= MIN_FOUND).sort((a, b) => all(b[1]) - all(a[1])).slice(0, 8).map(([name, c]) => ({
      name, n: { me: c.me, them: c.them }, of: sent, sample: all(c), confidence: confidence(all(c), [MIN_FOUND, 50, Infinity]),
      examples: show(PEOPLE.flatMap(who => spread(c.where.filter(i => messages[i].who === who), 3)).sort((a, b) => a - b)),
    })),
    periods: list.map(({ from, to }, n) => {
      if (inPeriod[n] < MIN_MESSAGES) return { from, to, count: inPeriod[n], enough: false };
      const inside = c => c.where.filter(i => messages[i].ms >= from && messages[i].ms < to);
      const top = [...themeCounts].filter(([, c]) => c.periods[n] >= 3).sort((a, b) => b[1].periods[n] - a[1].periods[n]).slice(0, 3);
      const typical = list.length < 2 ? [] : often.flatMap(([key, c]) => {
        const here = c.periods[n];
        if (here < 5 || here / inPeriod[n] < (TIMES_MORE * (all(c) - here)) / Math.max(1, counted.length - inPeriod[n])) return [];
        const z = score(here, all(c), inPeriod[n] / counted.length);
        return z < wordZ || new Set(inside(c).map(i => Math.floor(messages[i].ms / DAY))).size < 2 ? [] : [{ key, c, z }];
      }).sort((a, b) => b.z - a.z).slice(0, 5);
      const places = [...top.map(([, c]) => inside(c)[0]), ...typical.map(({ c }) => inside(c)[0])];
      return { from, to, count: inPeriod[n], enough: true, themes: top.map(([name, c]) => ({ name, share: c.periods[n] / inPeriod[n] })),
        words: typical.map(({ key }) => shown(key)), examples: show([...new Set(places)].sort((a, b) => a - b)) };
    }),
    appeared: both(0, 1), faded: both(1, 0),
  };
}

// How far is this from "spread evenly over the chat"? 0 is even, 3 is very unlikely by chance.
// Two ways to measure it, and the more careful one counts: the first is too easy to pass when a period is a small part of the chat.
function score(here, all, share) {
  const even = all * share, rest = all - here;
  const simple = (here - even) / Math.sqrt(even * (1 - share));
  const likelihood = here * Math.log(here / even) + (rest ? rest * Math.log(rest / (all - even)) : 0);
  return Math.min(simple, Math.sqrt(2 * Math.max(0, likelihood)));
}

// Words that cannot be a topic: common words, names of days, verb forms like "гледаш".
function boringWords(readWord) {
  const lists = [bulgarian, english];
  const list = new Set(lists.flatMap(l => [l.notTopics, l.nicknames, l.kindWords, l.nicknameBefore].flatMap(split)).flatMap(w => [w, readWord(w).entry || w]));
  const memory = new Map();
  return key => {
    if (!memory.has(key)) memory.set(key, isCommonWord(key) || list.has(key) || /[аяеи](?:ш|ме|х|хме|хте|ха)$|[ая]м$/.test(key));
    return memory.get(key);
  };
}
