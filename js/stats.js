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

/** All stats for a one-to-one chat. "me" is the player's name; the other person is "them". */
export function chatStats(chat, me, { gapHours = 6 } = {}) {
  const messages = { me: 0, them: 0 };
  const starts = { me: 0, them: 0 };
  const replies = { me: [], them: [] };
  const words = { me: [], them: [] };
  const emoji = [];
  const hours = new Array(24).fill(0);
  const days = new Set();
  let previous = null;

  for (const m of chat.messages) {
    const who = m.sender === me ? 'me' : 'them';
    const time = new Date(m.ms); // in the time zone of this phone or laptop
    messages[who]++;
    hours[time.getHours()]++;
    days.add(Date.UTC(time.getFullYear(), time.getMonth(), time.getDate()) / DAY);

    const silence = previous ? m.ms - previous.ms : Infinity;
    if (silence > gapHours * HOUR) starts[who]++;
    else if (previous.who !== who) replies[who].push(silence / 1000);
    previous = { who, ms: m.ms };

    words[who].push(...wordsIn(m.text));
    emoji.push(...emojiIn(m.text));
  }

  const wordCount = { me: countBy(words.me), them: countBy(words.them) };
  const most = Math.max(...hours);
  return {
    messages,
    conversationStarts: starts,
    medianReplySeconds: { me: median(replies.me), them: median(replies.them) }, // null: no replies
    hours,
    busiestHour: { hour: hours.indexOf(most), messages: most },
    topEmoji: ranked(countBy(emoji)),
    wordCount, // every word, as Map(word -> times)
    topWords: { me: interesting(wordCount.me), them: interesting(wordCount.them) },
    activeDays: days.size,
    longestStreakDays: longestStreak(days),
  };
}

/** Who follows you back. Returns null when either list is missing, so the question is skipped. */
export function followStats({ followers, following }) {
  if (!followers.size || !following.size) return null;
  return {
    followers: followers.size,
    following: following.size,
    followBack: [...following].filter(name => followers.has(name)),
    notFollowingBack: [...following].filter(name => !followers.has(name)),
  };
}

/* ---------- small helpers ---------- */
function countBy(list) {
  const counts = new Map();
  for (const item of list) counts.set(item, (counts.get(item) || 0) + 1);
  return counts;
}
const ranked = counts => [...counts].sort((a, b) => b[1] - a[1]);
const interesting = counts => ranked(counts).filter(([word]) => !isCommonWord(word)).slice(0, 30);

function median(list) {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function longestStreak(days) {
  let best = 0, run = 0;
  for (const day of [...days].sort((a, b) => a - b)) {
    run = days.has(day - 1) ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}
