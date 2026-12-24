// Style: words and emoji that are typical for one person, phrases both use, and whether the two styles grow alike.
import { confidence, spread } from './evidence.js';
import { LAUGHTER, emojiIn, isCommonWord } from './text.js';

const PEOPLE = ['me', 'them'];
const TOP = 5;
const other = who => (who === 'me' ? 'them' : 'me');

/**
 * readings[i] belongs to messages[i]: { keys, raw }, two lists of the same length. raw is each word as it was typed,
 * key is its dictionary entry, so "няма" and "nqma" are one word.
 */
export function styleTrends(messages, readings) {
  const emoji = messages.map(m => emojiIn(m.text));
  return {
    words: signatures(messages, readings.map(r => r.keys), readings.map(r => r.raw), typical),
    emoji: signatures(messages, emoji, emoji, () => true),
    phrases: sharedPhrases(messages, readings),
    alike: growingAlike(messages, readings.map((r, i) => [...r.raw, ...emoji[i]])),
  };
}

/** What styleTrends needs from one message. */
export function styleWords({ words }) {
  const real = words.filter(w => w.kind !== 'number');
  return { raw: real.map(w => w.word), keys: real.map(w => (LAUGHTER.test(w.word) ? laugh(w.word) : w.entry || w.word)) };
}
const typical = word => !isCommonWord(word) || LAUGHTER.test(word); // how somebody laughs is style too
const laugh = word => word.slice(0, 2).repeat(2); // "хахахаха" and "хахах" are the same laugh

/* ---------- typical for one person ---------- */
const MIN_USES = 5, MIN_DAYS = 3, TIMES_MORE = 3, MIN_Z = 3;

// Counts messages, not words, so "ha ha ha ha" in one message is one use.
function signatures(messages, keys, raw, allowed) {
  const sent = { me: 0, them: 0 };
  const counts = new Map(); // key -> { me, them, days, day }
  messages.forEach((m, i) => {
    if (!keys[i].length) return;
    sent[m.who]++;
    const day = new Date(m.ms).toDateString();
    for (const key of new Set(keys[i])) {
      if (!counts.has(key)) counts.set(key, { me: 0, them: 0, days: { me: 0, them: 0 }, last: {} });
      const c = counts.get(key);
      c[m.who]++;
      if (c.last[m.who] !== day) { c.days[m.who]++; c.last[m.who] = day; }
    }
  });
  const total = sent.me + sent.them;
  // With thousands of words, some look special only by chance. The more words, the stricter.
  const tested = [...counts.values()].filter(c => c.me + c.them >= MIN_USES).length;
  const minZ = Math.max(MIN_Z, Math.sqrt(2 * Math.log(Math.max(1, tested))));
  const find = who => [...counts].flatMap(([key, c]) => {
    if (c[who] < MIN_USES || c.days[who] < MIN_DAYS || !allowed(key)) return [];
    if (c[who] / sent[who] < (TIMES_MORE * c[other(who)]) / Math.max(1, sent[other(who)])) return [];
    // How far is this from "both use it equally often"? 0 is equal, 3 is very unlikely by chance.
    const all = c.me + c.them, share = sent[who] / total;
    const z = (c[who] - all * share) / Math.sqrt(all * share * (1 - share));
    return z >= minZ ? [{ key, n: { me: c.me, them: c.them }, z }] : [];
  }).sort((a, b) => b.z - a.z).slice(0, TOP);

  const found = { me: find('me'), them: find('them') };
  const examples = who => {
    const forms = new Map(found[who].map(f => [f.key, new Map()])), where = new Map(found[who].map(f => [f.key, []]));
    messages.forEach((m, i) => {
      if (m.who !== who) return;
      keys[i].forEach((key, k) => {
        if (!forms.has(key)) return;
        add(forms.get(key), raw[i][k]);
        if (where.get(key).at(-1) !== m) where.get(key).push(m);
      });
    });
    // Shown the way this person writes it most.
    return found[who].map(f => ({ text: most(forms.get(f.key)), n: f.n, examples: spread(where.get(f.key), 3).map(m => [m]) }));
  };
  return { sent, confidence: confidence(Math.min(sent.me, sent.them), [30, 100, 300]), me: examples('me'), them: examples('them') };
}

/* ---------- phrases both use ---------- */
const MIN_EACH = 3, LONGEST = 4;

// Longer phrases are only counted when both shorter parts were common enough. That keeps the lists small in big chats.
function sharedPhrases(messages, readings) {
  let good = new Map(); // phrase -> { me, them, first }
  const all = new Map();
  for (let size = 1; size <= LONGEST; size++) {
    const counts = new Map();
    messages.forEach((m, i) => {
      const { keys } = readings[i];
      const seen = new Set();
      for (let at = 0; at + size <= keys.length; at++) {
        const phrase = keys.slice(at, at + size).join(' ');
        if (seen.has(phrase)) continue;
        if (size > 1 && !(good.has(keys.slice(at, at + size - 1).join(' ')) && good.has(keys.slice(at + 1, at + size).join(' ')))) continue;
        seen.add(phrase);
        if (!counts.has(phrase)) counts.set(phrase, { me: 0, them: 0, first: {} });
        const c = counts.get(phrase);
        c[m.who]++;
        c.first[m.who] ??= { m, text: readings[i].raw.slice(at, at + size).join(' ') };
      }
    });
    good = new Map([...counts].filter(([, c]) => c.me >= MIN_EACH && c.them >= MIN_EACH));
    if (size > 1) for (const [phrase, c] of good) {
      all.set(phrase, c);
      // "лека нощ" is left out when it is nearly always part of "лека нощ слънце".
      for (const part of [phrase.slice(0, phrase.lastIndexOf(' ')), phrase.slice(phrase.indexOf(' ') + 1)])
        if (all.has(part) && uses(c) >= 0.7 * uses(all.get(part))) all.get(part).covered = true;
    }
  }
  const list = [...all].filter(([phrase, c]) => !c.covered && phrase.split(' ').some(typical));
  return list.sort(([, a], [, b]) => uses(b) - uses(a)).slice(0, TOP).map(([, { me, them, first }]) => {
    const [start, later] = PEOPLE.map(who => first[who]).sort((a, b) => a.m.ms - b.m.ms);
    return { text: start.text, n: { me, them }, firstBy: start.m.who, from: start.m.ms, to: later.m.ms, confidence: confidence(uses({ me, them }), [3, 10, 30]), examples: [[start.m], [later.m]] };
  });
}

const uses = c => Math.min(c.me, c.them);

/* ---------- growing alike ---------- */
const PARTS = 8;
const MIN_WORDS = 200, MAX_WORDS = 3000; // from each person in each part
const STEADY = 18; // of 28 pairs of parts. With no real change, this happens in about 3% of chats
const MIN_CHANGE = 0.03;

// Overlap: of 100 typical words and emoji, how many are the same for both. Words are compared as they were typed.
function growingAlike(messages, words) {
  const partOf = i => Math.floor((i * PARTS) / messages.length);
  const usedIn = new Map(); // word -> parts of the chat, as bits
  words.forEach((list, i) => { for (const w of list) usedIn.set(w, usedIn.get(w) | (1 << partOf(i))); });
  // Only words from at least half of the parts. That is style; the rest is mostly topics and names.
  const isStyle = w => { let bits = usedIn.get(w), n = 0; while (bits) { n += bits & 1; bits >>= 1; } return n >= PARTS / 2; };
  const parts = Array.from({ length: PARTS }, () => ({ me: [], them: [] }));
  messages.forEach((m, i) => { for (const w of words[i]) if (isStyle(w)) parts[partOf(i)][m.who].push(w); });

  // The same number of words everywhere, because small samples always look less alike.
  const size = Math.min(MAX_WORDS, ...parts.flatMap(p => [p.me.length, p.them.length]));
  const level = confidence(size, [MIN_WORDS, 500, 1500]);
  if (!level) return { confidence: null, size, needed: MIN_WORDS };
  const overlaps = parts.map(p => overlap(sample(p.me, size), sample(p.them, size)));
  let steady = 0;
  for (let a = 0; a < PARTS; a++) for (let b = a + 1; b < PARTS; b++) steady += Math.sign(overlaps[b] - overlaps[a]);
  const change = (overlaps[6] + overlaps[7] - overlaps[0] - overlaps[1]) / 2;
  const clear = Math.abs(steady) >= STEADY && Math.abs(change) >= MIN_CHANGE && Math.sign(steady) === Math.sign(change);
  return {
    confidence: level, size, trend: !clear ? 'same' : change > 0 ? 'more' : 'less',
    parts: overlaps.map((share, p) => ({ share, from: messages[Math.ceil((p * messages.length) / PARTS)].ms })),
  };
}
const sample = (list, n) => Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
function overlap(a, b) {
  const [me, them] = [a, b].map(list => { const counts = new Map(); for (const w of list) add(counts, w); return counts; });
  let same = 0;
  for (const [w, n] of me) same += Math.min(n, them.get(w) || 0);
  return same / a.length;
}

const add = (counts, item) => counts.set(item, (counts.get(item) || 0) + 1);
const most = counts => [...counts].sort((a, b) => b[1] - a[1])[0][0];
