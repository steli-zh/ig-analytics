// Timing: how fast each person replies, by time of day and weekday, with and without likely sleep hours, and long silences.
import { confidence } from './evidence.js';
import { median } from './stats.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const REPLY = 6 * HOUR; // the same as in stats.js: longer is a new conversation
const SILENCE = DAY; // so a normal night is not a silence
const BLOCK = 3; // hours in one part of the day
const MIN_REPLIES = 10;
const PEOPLE = ['me', 'them'];

/* ---------- likely sleep hours ---------- */
const SLEEP = 8; // hours
const FIRST_START = 21, STARTS = 8; // sleep starts between 21:00 and 04:00, so quiet work hours are not taken for sleep
const MIN_MESSAGES = 50;
const MAX_ACTIVE = 0.1; // more messages than this in the quietest 8 hours: no clear sleep

/** hours: messages this person sent in each hour of the day. Returns { from, to } in full hours, or null when it is not clear. */
export function sleepHours(hours) {
  const all = hours.reduce((a, b) => a + b, 0);
  if (all < MIN_MESSAGES) return null;
  const options = Array.from({ length: STARTS }, (_, i) => {
    const from = (FIRST_START + i) % 24;
    const sent = Array.from({ length: SLEEP }, (_, h) => hours[(from + h) % 24]).reduce((a, b) => a + b, 0);
    return { from, sent, far: Math.abs(i - 3) }; // equally quiet: closest to 00:00
  });
  const best = options.sort((a, b) => a.sent - b.sent || a.far - b.far)[0];
  return best.sent / all <= MAX_ACTIVE ? { from: best.from, to: (best.from + SLEEP) % 24 } : null;
}

const asleep = (sleep, ms) => (new Date(ms).getHours() - sleep.from + 24) % 24 < SLEEP;
function touchesSleep(sleep, from, to) {
  for (let ms = from; ms < to; ms += HOUR) if (asleep(sleep, ms)) return true;
  return asleep(sleep, to);
}

/* ---------- all of it ---------- */
export function timingTrends(messages) {
  const hours = { me: new Array(24).fill(0), them: new Array(24).fill(0) };
  const replies = []; // { who, wait, hour, weekday, pair }
  const silences = [];
  let previous = null;
  for (const m of messages) {
    hours[m.who][new Date(m.ms).getHours()]++;
    if (previous) {
      const wait = m.ms - previous.ms;
      if (wait >= SILENCE) silences.push({ ms: wait, brokenBy: m.who, pair: [previous, m] });
      if (previous.who !== m.who && wait <= REPLY) {
        const received = new Date(previous.ms); // when the message came, not when the reply was sent
        replies.push({ who: m.who, wait, hour: received.getHours(), weekday: (received.getDay() + 6) % 7, pair: [previous, m] });
      }
    }
    previous = m;
  }

  const sleep = { me: sleepHours(hours.me), them: sleepHours(hours.them) };
  const awake = sleep.me && sleep.them ? replies.filter(r => !touchesSleep(sleep[r.who], r.pair[0].ms, r.pair[1].ms)) : null;
  const broken = { me: 0, them: 0 };
  for (const s of silences) broken[s.brokenBy]++;
  return {
    sleep,
    all: replyTimes(replies),
    awake: awake && replyTimes(awake, true),
    silences: {
      n: broken, of: { me: silences.length, them: silences.length }, sample: silences.length, confidence: confidence(silences.length),
      longest: [...silences].sort((a, b) => b.ms - a.ms).slice(0, 5),
    },
  };
}

// guessed: sleep hours are a guess, so these numbers never get high confidence.
function replyTimes(replies, guessed) {
  const n = { me: 0, them: 0 };
  for (const r of replies) n[r.who]++;
  const level = confidence(Math.min(n.me, n.them));
  const usual = summary(replies);
  return {
    n, usual, confidence: guessed && level === 'high' ? 'medium' : level,
    parts: groups(replies, 24 / BLOCK, r => Math.floor(r.hour / BLOCK)),
    weekdays: groups(replies, 7, r => r.weekday),
    // The replies closest to the usual time, so everyone can check what "usual" looks like.
    examples: PEOPLE.flatMap(who => (usual[who] === null ? [] : replies.filter(r => r.who === who)
      .sort((a, b) => Math.abs(a.wait - usual[who] * 1000) - Math.abs(b.wait - usual[who] * 1000)).slice(0, 3)))
      .map(r => r.pair).sort((a, b) => a[0].ms - b[0].ms),
  };
}

const groups = (replies, count, groupOf) => {
  const list = Array.from({ length: count }, () => []);
  for (const r of replies) list[groupOf(r)].push(r);
  return list.map(summary);
};
// Median seconds for each person. null: not enough replies.
const summary = replies => Object.fromEntries(PEOPLE.map(who => {
  const waits = replies.filter(r => r.who === who).map(r => r.wait / 1000);
  return [who, waits.length >= MIN_REPLIES ? median(waits) : null];
}));
