// Change over time: each period of the chat against the rest of the same chat, and the 5 findings that stand out most.
// Never against other people or chats: "unusual" only means unusual for these two.
import { confidence, spread } from './evidence.js';
import { TENSE } from './friction.js';
import { median } from './stats.js';
import { periods } from './topics.js';
import { WARM } from './warmth.js';

const HOUR = 3600 * 1000, DAY = 24 * HOUR;
const GAP = 6 * HOUR; // the same as in stats.js: a longer silence starts a new conversation
const PEOPLE = ['me', 'them'];
const MIN_MESSAGES = 100, MIN_PERIODS = 2; // for the whole section
const MIN_IN = 30; // messages in a period
const MIN_FEW = 10; // replies or conversations in a period
const MIN_HITS = 10;
const MIN_DAYS = 5, MIN_BLOCKS = 3;
const TIMES_MORE = 1.5, MORE_POINTS = 0.15; // smaller differences are not interesting, even when they are certain
const MIN_Z = 3.5, CLEAR_CHANGE = 2.8;
const FINDINGS = 5, MAX_TOPICS = 2;

// Days by the clock of this device, so that summer time does not move them.
const dayOf = ms => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };

/** warm[i], hard[i] and themes[i] belong to messages[i]; null in languages without word lists. hardAt: places of messages that count as hard. */
export function changeTrends(messages, warm, hardAt, themes) {
  if (messages.length < MIN_MESSAGES) return { enough: false, count: messages.length, needed: MIN_MESSAGES };
  const { unit, list } = periods(messages[0].ms, messages.at(-1).ms);
  const days = messages.map(m => dayOf(m.ms));
  const firstDay = days[0], lastDay = days.at(-1);

  // One evening can have 100 messages about one thing. So days (in long chats: weeks) are compared, not single messages.
  const size = unit === 'week' ? 1 : 7;
  const blocks = []; // { p, days }
  const starts = list.map(({ from, to }) => ({ from: Math.max(firstDay, dayOf(from)), to: Math.min(lastDay + 1, dayOf(to)), block: 0 }));
  starts.forEach((s, p) => {
    s.block = blocks.length;
    for (let d = s.from; d < s.to; d += size) blocks.push({ p, days: Math.min(size, s.to - d) });
  });
  let p = 0;
  const blockOf = days.map(d => {
    while (d >= starts[p].to) p++;
    return starts[p].block + Math.floor((d - starts[p].from) / size);
  });
  const inPeriod = list.map(() => 0);
  for (const b of blockOf) inPeriod[blocks[b].p]++;
  const enough = inPeriod.map(n => n >= MIN_IN);
  if (enough.filter(Boolean).length < MIN_PERIODS) return { enough: false, count: messages.length, needed: MIN_MESSAGES, short: true };

  /* ---------- what is measured ---------- */
  // Each event is one chance: a message, a reply or a new conversation. hit: did it happen there?
  const measures = [];
  const add = (key, who, events, options = {}) => measures.push({ key, who, events, ...options });
  const all = messages.map((_, i) => i);
  const single = i => [messages[i]];

  add('share', null, all.map(i => ({ i, hit: messages[i].who === 'me' })), { points: true, show: single });
  const begins = all.filter(i => i && messages[i].ms - messages[i - 1].ms > GAP);
  add('starts', null, begins.map(i => ({ i, hit: messages[i].who === 'me' })), { points: true, min: MIN_FEW, show: single });

  const usual = {}, replies = {};
  for (const who of PEOPLE) {
    replies[who] = all.filter(i => i && messages[i].who === who && messages[i - 1].who !== who && messages[i].ms - messages[i - 1].ms <= GAP)
      .map(i => ({ i, wait: (messages[i].ms - messages[i - 1].ms) / 1000 }));
    usual[who] = replies[who].length ? median(replies[who].map(r => r.wait)) : 0;
    for (const r of replies[who]) r.hit = r.wait > usual[who];
    add('reply', who, replies[who], { min: MIN_FEW, times: true, show: i => [messages[i - 1], messages[i]] });
  }
  const isHard = new Set(hardAt);
  const isWarm = i => !warm[i].sarcastic && WARM.some(k => warm[i].kinds.has(k));
  const known = all.filter(i => warm[i]);
  for (const who of PEOPLE) {
    const own = known.filter(i => messages[i].who === who);
    add('warm', who, own.map(i => ({ i, hit: isWarm(i) })), { lists: true, show: single });
    add('hard', who, own.map(i => ({ i, hit: isHard.has(i) })), { lists: true, show: single });
  }
  const withWords = all.filter(i => themes[i]);
  const names = new Map();
  for (const i of withWords) for (const t of themes[i]) names.set(t, (names.get(t) || 0) + 1);
  for (const [theme, n] of names) if (n >= MIN_HITS) add('topic', null, withWords.map(i => ({ i, hit: themes[i].has(theme) })), { lists: true, theme, show: single });

  /* ---------- each period against the rest ---------- */
  const count = events => {
    const n = blocks.map(() => 0), of = blocks.map(() => 0);
    for (const { i, hit } of events) { of[blockOf[i]]++; if (hit) n[blockOf[i]]++; }
    return { n, of };
  };
  const perDay = { n: blocks.map(() => 0), of: blocks.map(b => b.days) };
  for (const b of blockOf) perDay.n[b]++;

  const tests = (measures.length + 1) * list.length;
  const strict = Math.max(MIN_Z, Math.sqrt(2 * Math.log(tests)));
  const candidates = [];
  const best = (m, counts, isEnough, finding) => {
    const found = list.flatMap((_, at) => {
      if (!enough[at]) return [];
      const c = compare(counts, i => blocks[i].p === at);
      if (!c || c.blocks < MIN_BLOCKS || !isEnough(c) || Math.abs(c.z) < strict) return [];
      const more = finding(c, at);
      return more ? [{ key: m.key, who: m.who, theme: m.theme, at, up: c.z > 0, score: Math.abs(c.z), ...more }] : [];
    });
    // The same thing in several periods is one finding.
    if (found.length) candidates.push(found.sort((a, b) => b.score - a.score)[0]);
  };
  const apart = (a, b) => Math.max(a, b) >= TIMES_MORE * Math.min(a, b);

  best({ key: 'messages', who: null }, perDay, c => c.of >= MIN_DAYS, (c, at) => apart(c.rate, c.rest) && {
    value: c.rate, rest: c.rest, sample: c.n, confidence: confidence(c.n, [MIN_IN, 100, 300]),
    examples: spread(all.filter(i => blocks[blockOf[i]].p === at), 3).map(single) });
  for (const m of measures) {
    const min = m.min || MIN_IN;
    // For "less than usual" the usual number would have given at least 10.
    const isEnough = c => c.of >= min && c.ofRest >= min && (m.points || m.times || Math.max(c.n, c.of * c.rest) >= MIN_HITS);
    best(m, count(m.events), isEnough, (c, at) => {
      const inside = m.events.filter(e => blocks[blockOf[e.i]].p === at);
      let [value, rest] = [c.rate, c.rest];
      if (m.times) {
        value = median(inside.map(e => e.wait));
        rest = median(m.events.filter(e => blocks[blockOf[e.i]].p !== at).map(e => e.wait));
        if (Math.abs(value - rest) < 60) return null;
      }
      if (m.points ? Math.abs(value - rest) < MORE_POINTS : !apart(value, rest)) return null;
      const typical = inside.filter(e => (m.times || m.points ? e.hit === c.z > 0 : e.hit));
      return { value, rest, sample: c.of, n: c.n, confidence: confidence(c.of, [min, m.min ? 30 : 100, m.lists ? Infinity : m.min ? 100 : 300]),
        examples: spread(typical.map(e => e.i), 3).map(m.show) };
    });
  }
  candidates.push(...records(messages, days));

  /* ---------- the numbers for each period ---------- */
  const middle = Math.floor(blocks.length / 2);
  const line = (counts, min) => ({ counts, min });
  const pick = (key, who) => count(measures.find(m => m.key === key && m.who === who).events);
  const both = make => ({ me: make('me'), them: make('them') });
  const flip = counts => ({ n: counts.n.map((n, b) => counts.of[b] - n), of: counts.of });
  const ofPeople = counts => ({ me: counts, them: flip(counts) });
  const share = pick('share', null);
  const lines = {
    messages: both(who => line({ n: ofPeople(share)[who].n, of: perDay.of }, 1)),
    reply: both(who => line(pick('reply', who), MIN_FEW)),
    starts: both(who => line(ofPeople(pick('starts', null))[who], MIN_FEW)),
    warm: both(who => line(pick('warm', who), MIN_IN)),
    hard: both(who => line(pick('hard', who), MIN_IN)),
  };
  const over = {};
  for (const [key, people] of Object.entries(lines)) {
    over[key] = both(who => {
      const { counts, min } = people[who];
      const waits = key === 'reply' && inGroups(replies[who], e => blocks[blockOf[e.i]].p, list.length);
      const values = list.map((_, at) => {
        if (!enough[at]) return null;
        const [n, of] = sums(counts, b => blocks[b].p === at);
        return of < min ? null : key === 'reply' ? median(waits[at].map(e => e.wait)) : n / of;
      });
      const total = sums(counts, () => true)[0];
      const c = compare(counts, b => b >= middle);
      const clear = c && Math.min(c.of, c.ofRest) >= min && (['reply', 'starts'].includes(key) || total >= MIN_HITS);
      return { values, total, trend: !clear ? null : Math.abs(c.z) < CLEAR_CHANGE ? 'same' : c.z > 0 ? 'more' : 'less' };
    });
  }
  let topics = 0;
  const findings = candidates.sort((a, b) => b.score - a.score).filter(c => c.key !== 'topic' || ++topics <= MAX_TOPICS).slice(0, FINDINGS)
    .map(c => (c.at === undefined ? c : { ...c, period: list[c.at] }));
  return { enough: true, count: messages.length, from: messages[0].ms, to: messages.at(-1).ms, unit, findings,
    periods: list.map((period, at) => ({ ...period, count: inPeriod[at], enough: enough[at] })), over };
}

const inGroups = (events, groupOf, size) => {
  const groups = Array.from({ length: size }, () => []);
  for (const e of events) groups[groupOf(e)].push(e);
  return groups;
};
const sums = ({ n, of }, inside) => n.reduce((s, x, b) => (inside(b) ? [s[0] + x, s[1] + of[b]] : s), [0, 0]);

/** How far is the rate inside from the rate outside? z counts how much the blocks normally differ, so one wild evening is not a finding. */
export function compare(counts, inside) {
  const [n, of] = sums(counts, inside), [nRest, ofRest] = sums(counts, b => !inside(b));
  if (!of || !ofRest) return null;
  const rate = n / of, rest = nRest / ofRest, usual = (n + nRest) / (of + ofRest);
  let spreadOut = 0, blocks = 0;
  counts.n.forEach((x, b) => {
    spreadOut += (x - usual * counts.of[b]) ** 2;
    if (counts.of[b] && inside(b)) blocks++;
  });
  const chance = usual < 1 ? usual * (1 - usual) : usual; // never less than pure chance
  const noise = Math.max(spreadOut / (of + ofRest), chance);
  return { n, of, nRest, ofRest, rate, rest, blocks, z: noise ? (rate - rest) / Math.sqrt(noise * (1 / of + 1 / ofRest)) : 0 };
}

/* ---------- one day or one silence that is far above all others ---------- */
function records(messages, days) {
  const found = [];
  const score = times => Math.min(6, 2 * times);
  const perDay = new Map();
  days.forEach((d, i) => { if (!perDay.has(d)) perDay.set(d, []); perDay.get(d).push(i); });
  const busy = [...perDay.values()].sort((a, b) => b.length - a.length);
  if (busy.length >= 10 && busy[0].length >= 50 && busy[0].length >= 2 * busy[1].length) found.push({ key: 'day', who: null, up: true, ms: messages[busy[0][0]].ms,
    value: busy[0].length, next: busy[1].length, rest: median(busy.map(d => d.length)), sample: busy.length, score: score(busy[0].length / busy[1].length),
    confidence: confidence(busy.length), examples: spread(busy[0], 3).map(i => [messages[i]]) });
  const silences = messages.slice(1).map((m, k) => ({ ms: m.ms - messages[k].ms, pair: [messages[k], m] })).filter(s => s.ms >= DAY).sort((a, b) => b.ms - a.ms);
  if (silences.length >= 5 && silences[0].ms >= 3 * DAY && silences[0].ms >= 2 * silences[1].ms) found.push({ key: 'silence', who: silences[0].pair[1].who, up: true,
    ms: silences[0].pair[0].ms, value: silences[0].ms, next: silences[1].ms, sample: silences.length, score: score(silences[0].ms / silences[1].ms),
    confidence: confidence(silences.length, [5, 30, 100]), examples: [silences[0].pair] });
  return found;
}
