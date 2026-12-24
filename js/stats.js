// Turns the data from read-export.js into the numbers for the game.
import { emojiIn, isCommonWord, wordsIn } from './text.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

/**
 * Guess which person uploaded the export. Returns a name, or null when it is not clear
 * (for example with only one chat). The page must always ask the player to confirm.
 */
export function guessMe({ chats, profile }) {
  const chatCount = countBy(chats.flatMap(c => c.people));
  if (chatCount.has(profile.name)) return profile.name;
  const [first, second] = ranked(chatCount);
  return first && first[1] > (second?.[1] ?? 0) ? first[0] : null;
}

/** Names to choose from when the player tells us who they are. Most chats first. */
export function possibleMe({ chats }) {
  return ranked(countBy(chats.filter(c => !c.isGroup).flatMap(c => c.people))).map(([name]) => name);
}

/**
 * Chats the game can use: one-to-one, enough messages, and both people wrote something.
 * Each one gets "them", the name of the other person.
 */
export function playableChats({ chats }, me, { minMessages = 10 } = {}) {
  return chats
    .filter(c => c.people.length === 2 && c.people.includes(me) && c.messages.length >= minMessages)
    .filter(c => c.messages.some(m => m.sender === me) && c.messages.some(m => m.sender !== me))
    .map(c => ({ ...c, them: c.people.find(p => p !== me) }));
}

/**
 * All stats for a one-to-one chat. "me" is the player's name; the other person is "them".
 * from and to (in ms, "to" not included) limit the dates. Returns null when no message is left.
 */
export function chatStats(chat, me, { gapHours = 6, from = -Infinity, to = Infinity } = {}) {
  const messages = { me: 0, them: 0 };
  const starts = { me: 0, them: 0 };
  const replies = { me: [], them: [] };
  const words = { me: [], them: [] };
  const emoji = { me: [], them: [] };
  const types = { me: [], them: [] };
  const hours = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0); // Monday first
  const months = new Map(); // "2026-01" -> messages
  const days = new Map(); // day number since 1970 -> messages
  let previous = null;

  for (const m of chat.messages) {
    const who = m.sender === me ? 'me' : 'them';
    if (m.ms < from || m.ms >= to) { // not counted, but it can still be the message someone replied to
      previous = { who, ms: m.ms };
      continue;
    }
    const time = new Date(m.ms); // in the time zone of this phone or laptop
    messages[who]++;
    hours[time.getHours()]++;
    weekdays[(time.getDay() + 6) % 7]++;
    addOne(months, monthKey(time.getFullYear(), time.getMonth()));
    addOne(days, Date.UTC(time.getFullYear(), time.getMonth(), time.getDate()) / DAY);
    types[who].push(m.type);

    const silence = previous ? m.ms - previous.ms : Infinity;
    if (silence > gapHours * HOUR) starts[who]++;
    else if (previous.who !== who) replies[who].push(silence / 1000);
    previous = { who, ms: m.ms };

    words[who].push(...wordsIn(m.text));
    emoji[who].push(...emojiIn(m.text));
  }

  if (!days.size) return null;
  const wordCount = { me: countBy(words.me), them: countBy(words.them) };
  const most = Math.max(...hours);
  const [busiestDay, busiestDayMessages] = ranked(days)[0];
  return {
    messages,
    conversationStarts: starts,
    medianReplySeconds: { me: median(replies.me), them: median(replies.them) }, // null: no replies
    hours,
    weekdays,
    months: everyMonth(months),
    busiestHour: { hour: hours.indexOf(most), messages: most },
    topEmoji: ranked(countBy([...emoji.me, ...emoji.them])),
    emojiTotal: { me: emoji.me.length, them: emoji.them.length },
    types: { me: Object.fromEntries(countBy(types.me)), them: Object.fromEntries(countBy(types.them)) },
    wordCount, // every word, as Map(word -> times)
    wordTotal: { me: words.me.length, them: words.them.length },
    topWords: { me: interesting(wordCount.me), them: interesting(wordCount.them) },
    firstDay: isoDay(Math.min(...days.keys())),
    lastDay: isoDay(Math.max(...days.keys())),
    busiestDay: { day: isoDay(busiestDay), messages: busiestDayMessages },
    activeDays: days.size,
    longestStreakDays: longestStreak(days),
  };
}

/**
 * The three lists for the followers page. Each person is { name, ms }, where ms is the follow date.
 * Returns null when either list is missing: with one list we cannot know who follows back.
 */
export function followStats({ followers, following }) {
  if (!followers.size || !following.size) return null;
  const people = (list, keep, date) => [...list.keys()].filter(keep).map(name => ({ name, ms: date(name) }));
  // Mutual starts when the second person follows. Unknown if either date is unknown.
  const later = name => (followers.get(name) && following.get(name) ? Math.max(followers.get(name), following.get(name)) : null);
  return {
    followers: followers.size,
    following: following.size,
    dontFollowMe: people(following, name => !followers.has(name), name => following.get(name)),
    iDontFollow: people(followers, name => !following.has(name), name => followers.get(name)),
    mutual: people(following, name => followers.has(name), later),
  };
}

/* ---------- small helpers ---------- */
const addOne = (counts, item) => counts.set(item, (counts.get(item) || 0) + 1);
function countBy(list) {
  const counts = new Map();
  for (const item of list) addOne(counts, item);
  return counts;
}
const isoDay = day => new Date(day * DAY).toISOString().slice(0, 10);
const monthKey = (year, month) => `${year}-${String(month + 1).padStart(2, '0')}`;

// All months from first to last, so a quiet month shows as 0 instead of missing.
function everyMonth(counts) {
  const keys = [...counts.keys()].sort();
  const list = [];
  let [year, month] = keys[0].split('-').map(Number);
  for (let key = keys[0]; key <= keys.at(-1); key = monthKey(year, month - 1)) {
    list.push([key, counts.get(key) || 0]);
    if (++month > 12) { month = 1; year++; }
  }
  return list;
}
const ranked = counts => [...counts].sort((a, b) => b[1] - a[1]);
const interesting = counts => ranked(counts).filter(([word]) => !isCommonWord(word)).slice(0, 30);

export function median(list) {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function longestStreak(days) {
  let best = 0, run = 0;
  for (const day of [...days.keys()].sort((a, b) => a - b)) {
    run = days.has(day - 1) ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}
