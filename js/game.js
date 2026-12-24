// The rules of the game: which questions to ask, and how many points a guess gets.
// Nothing here touches the page, so tests/tests.js can check it.
import { showEmoji } from './text.js';

const QUESTIONS = 10;
const MIN_WORD_COUNT = 3; // a word said once or twice is not worth asking about

/**
 * Make the questions for one game. Uses chatStats() and followStats() from stats.js.
 * A question without a fair answer (a tie, or missing data) is replaced by a spare one.
 * Very small chats can run out of spares, and then the game is shorter.
 *
 * Each question has: text, reveal (the real answer in words), and either
 *   type "choice": options [{ value, label }] and answer, or
 *   type "number": min, max, step, answer, unit, and "hour: true" for the hour question
 */
export function makeQuestions({ stats, follow, them, random = Math.random }) {
  const tools = { stats, follow, them, random };
  const myWords = wordQuestions('me', tools);
  const spares = [...myWords.slice(2), ...wordQuestions('them', tools), ...dayQuestions(tools)];
  const planned = [
    whoSendsMore(tools),
    howManySent('me', tools),
    howManySent('them', tools),
    myWords[0],
    myWords[1],
    busiestHour(tools),
    topEmoji(tools),
    whoRepliesFaster(tools),
    whoStartsMore(tools),
    followsBack(tools),
  ];
  return planned.map(question => question || spares.shift()).filter(Boolean).slice(0, QUESTIONS);
}

/** Points from 0 to 100. */
export function points(question, guess) {
  if (question.type === 'choice') return guess === question.answer ? 100 : 0;
  if (question.hour) {
    // 23:00 and 0:00 are one hour apart. Each hour off costs 25 points.
    const off = Math.min(...question.answers.map(a => Math.min(Math.abs(guess - a), 24 - Math.abs(guess - a))));
    return Math.max(0, 100 - 25 * off);
  }
  // With large numbers the slider moves in steps, so the closest step counts as exact.
  const reach = question.step > 1 ? question.step / 2 : 0;
  const off = Math.max(0, Math.abs(guess - question.answer) - reach);
  return Math.max(0, Math.round(100 * (1 - off / question.answer)));
}

/* ---------- the questions ---------- */
const number = n => n.toLocaleString('en-US');
const people = them => [{ value: 'me', label: 'Me' }, { value: 'them', label: them }];

function whoSendsMore({ stats: { messages }, them }) {
  if (messages.me === messages.them) return null;
  const answer = messages.me > messages.them ? 'me' : 'them';
  // No numbers here: they are the answers to the next two questions.
  return { type: 'choice', text: 'Who sends more messages?', options: people(them), answer,
    reveal: answer === 'me' ? 'You send more.' : `${them} sends more.` };
}

function howManySent(who, { stats, them, random }) {
  const answer = stats.messages[who];
  return { type: 'number', ...slider(answer, random), answer, unit: 'messages',
    text: who === 'me' ? 'How many messages did you send?' : `How many messages did ${them} send?`,
    reveal: `${who === 'me' ? 'You' : them} sent ${number(answer)} messages.` };
}

function wordQuestions(who, { stats, them, random }) {
  const often = stats.topWords[who].filter(([, times]) => times >= MIN_WORD_COUNT).slice(0, 10);
  return shuffle(often, random).map(([word, answer]) => ({
    type: 'number', ...slider(answer, random), answer, unit: 'times',
    text: `How many times did ${who === 'me' ? 'you' : them} say "${word}"?`,
    reveal: `${who === 'me' ? 'You' : them} said "${word}" ${number(answer)} times.` }));
}

function busiestHour({ stats: { hours, busiestHour: { messages } } }) {
  const answers = hours.flatMap((n, hour) => (n === messages ? [hour] : []));
  if (answers.length > 3) return null; // no clear busiest hour
  return { type: 'number', hour: true, min: 0, max: 23, step: 1, answer: answers[0], answers,
    text: 'What is your busiest texting hour?',
    reveal: `${answers.map(hourLabel).join(' and ')}, with ${number(messages)} messages${answers.length > 1 ? ' each' : ''}.` };
}

const POPULAR = ['😂', '❤', '😍', '🥰', '😭', '👍', '🔥', '😘'];
function topEmoji({ stats, random }) {
  const [first, ...rest] = stats.topEmoji;
  if (!first || rest[0]?.[1] === first[1]) return null; // no emoji, or a tie
  const others = [...new Set([...rest.map(([e]) => e), ...POPULAR])].filter(e => e !== first[0]).slice(0, 3);
  return { type: 'choice', text: 'Which emoji do you two use most?', answer: first[0],
    options: shuffle([first[0], ...others], random).map(e => ({ value: e, label: showEmoji(e) })),
    reveal: `${showEmoji(first[0])}, used ${times(first[1])}.` };
}

function whoRepliesFaster({ stats: { medianReplySeconds: { me, them: theirs } }, them }) {
  if (me === null || theirs === null || duration(me) === duration(theirs)) return null;
  return { type: 'choice', text: 'Who replies faster?', options: people(them), answer: me < theirs ? 'me' : 'them',
    reveal: `You usually reply in ${duration(me)}, ${them} in ${duration(theirs)}.` };
}

function whoStartsMore({ stats: { conversationStarts: { me, them: theirs } }, them }) {
  if (me === theirs) return null;
  return { type: 'choice', text: 'Who starts more conversations?', options: people(them), answer: me > theirs ? 'me' : 'them',
    reveal: `You started ${number(me)}, ${them} started ${number(theirs)}.` };
}

function followsBack({ follow, random }) {
  if (!follow) return null;
  // First choose yes or no, then an account. Otherwise "yes" is nearly always right for some players.
  const groups = [['yes', follow.followBack], ['no', follow.notFollowingBack]].filter(([, names]) => names.length);
  const [answer, names] = pick(groups, random);
  const user = `@${pick(names, random)}`;
  return { type: 'choice', text: `Does ${user} follow you back?`, answer,
    options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }],
    note: 'Based on your export. If you did not choose All time, some people may be missing.',
    reveal: answer === 'yes' ? `Yes, ${user} follows you back.` : `No, ${user} does not follow you back.` };
}

function dayQuestions({ stats: { longestStreakDays, activeDays }, random }) {
  const list = [];
  if (longestStreakDays >= 3) list.push({ type: 'number', ...slider(longestStreakDays, random), answer: longestStreakDays, unit: 'days',
    text: 'What is your longest streak of days in a row with messages?', reveal: `${number(longestStreakDays)} days in a row.` });
  if (activeDays >= 3) list.push({ type: 'number', ...slider(activeDays, random), answer: activeDays, unit: 'days',
    text: 'On how many different days did you two write?', reveal: `On ${number(activeDays)} days.` });
  return list;
}

/* ---------- helpers ---------- */
export const hourLabel = hour => `${hour}:00–${(hour + 1) % 24}:00`;
const times = n => (n === 1 ? 'once' : `${number(n)} times`);

// The end of the slider is random, so its length does not give the answer away.
function slider(answer, random) {
  const end = Math.max(10, answer * (1.2 + 2.8 * random()));
  const digits = Math.floor(Math.log10(end));
  const round = 10 ** (digits - 1);
  return { min: 0, max: Math.ceil(end / round) * round, step: Math.max(1, 10 ** (digits - 2)) };
}

function duration(seconds) {
  if (seconds < 60) return `${Math.round(seconds)} sec`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  return `${(seconds / 3600).toFixed(1)} hours`;
}

const pick = (list, random) => list[Math.floor(random() * list.length)];
function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
