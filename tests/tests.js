// Checks the reading and stats code against the known answers. See README.md for how to run it.
import { ZipWriter, BlobWriter, BlobReader, TextReader } from '../vendor/zip.js/zip.min.js';
import { findPeople } from '../js/followers-page.js';
import { hourLabel, makeQuestions, points } from '../js/game.js';
import { ExportError, messageType, readExport } from '../js/read-export.js';
import { chatStats, followStats, guessMe, playableChats, possibleMe } from '../js/stats.js';
import { emojiIn, fixText, isCommonWord, showEmoji, wordsIn } from '../js/text.js';
import { checkBalance } from './balance-tests.js';
import { checkFriction } from './friction-tests.js';
import { checkLanguage, checkTrends } from './language-tests.js';
import { checkStyle } from './style-tests.js';
import { checkTiming } from './timing-tests.js';
import { checkChanges } from './change-tests.js';
import { checkTopics } from './topic-tests.js';
import { checkWarmth } from './warmth-tests.js';

let passed = 0, failed = 0;

function same(name, found, expected) {
  const a = JSON.stringify(found), b = JSON.stringify(expected);
  const ok = a === b;
  ok ? passed++ : failed++;
  const li = document.createElement('li');
  li.className = ok ? 'pass' : 'fail';
  li.textContent = name;
  if (!ok) {
    const pre = document.createElement('pre');
    pre.textContent = `expected ${b}\nfound    ${a}`;
    li.append(pre);
  }
  document.querySelector('#results').append(li);
}

async function load(name) {
  const response = await fetch(`../fake-data/${name}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${name} is missing. Run: python tools/make_fake_export.py`);
  return response;
}
const loadZip = async name => new File([await (await load(name)).blob()], name);

function checkMainChat(label, stats, want) {
  same(`${label}: messages`, stats.messages, want.messages);
  same(`${label}: conversation starts`, stats.conversationStarts, want.conversation_starts);
  same(`${label}: reply speed`, stats.medianReplySeconds, want.median_reply_seconds);
  same(`${label}: busiest hour`, stats.busiestHour, want.busiest_hour);
  same(`${label}: top emoji`, stats.topEmoji.slice(0, want.top_emoji.length), want.top_emoji);
  for (const who of ['me', 'them']) {
    const counts = Object.fromEntries(Object.keys(want.words[who]).map(w => [w, stats.wordCount[who].get(w) || 0]));
    same(`${label}: word counts (${who})`, counts, want.words[who]);
  }
  same(`${label}: messages per month`, stats.months, want.months);
  same(`${label}: messages per weekday`, stats.weekdays, want.weekdays);
  same(`${label}: first, last and busiest day`, [stats.firstDay, stats.lastDay, stats.busiestDay],
    [want.first_day, want.last_day, want.busiest_day]);
  same(`${label}: total words and emoji`, [stats.wordTotal, stats.emojiTotal], [want.word_total, want.emoji_total]);
  for (const who of ['me', 'them']) {
    const sorted = types => Object.entries(types).sort();
    same(`${label}: photos, voice notes and more (${who})`, sorted(stats.types[who]), sorted(want.types[who]));
  }
  same(`${label}: active days`, stats.activeDays, want.active_days);
  same(`${label}: longest streak`, stats.longestStreakDays, want.longest_streak_days);
}

async function run() {
  const [expected, full, single] = await Promise.all([
    load('expected.json').then(r => r.json()), loadZip('fake-export-full.zip'), loadZip('fake-export-single-chat.zip')]);

  // The fake chats happen in winter in Bulgaria, and hours are shown in this computer's time zone.
  if (new Date('2026-01-15T12:00Z').getTimezoneOffset() !== -120)
    throw new Error('Set this computer to the Sofia time zone to run the tests.');

  /* full export */
  const data = await readExport([full]);
  const mainChat = data.chats.find(c => c.title === expected.main_chat.title);
  const tieChat = data.chats.find(c => c.title === expected.tie_chat.title);
  same('Full export: one-to-one chats', data.chats.filter(c => !c.isGroup).length, expected.one_to_one_chats);
  same('Full export: group chats', data.chats.filter(c => c.isGroup).length, expected.group_chats);
  same('Full export: finds me', guessMe(data), expected.me);
  same('Full export: no unreadable files', data.unreadable, []);
  checkMainChat('Full export', chatStats(mainChat, expected.me), expected.main_chat);
  same('Tie chat: messages', chatStats(tieChat, expected.me).messages, expected.tie_chat.messages);

  await checkFollowers(expected.follow, data);

  const top = chatStats(mainChat, expected.me).topWords;
  same('Top word is not a common word', top.me[0], ['кафе', 24]);
  same('No common words in the top list', [...top.me, ...top.them].filter(([w]) => isCommonWord(w)), []);

  /* one chat only */
  const one = await readExport([single]);
  same('Single chat: does not guess who I am', guessMe(one), null);
  same('Single chat: no follower data', followStats(one), null);
  checkMainChat('Single chat', chatStats(one.chats[0], expected.me), expected.main_chat);
  same('Same zip twice: nothing counted twice', (await readExport([single, single])).chats[0].messages.length, one.chats[0].messages.length);

  checkGame(expected, chatStats(mainChat, expected.me), chatStats(tieChat, expected.me));
  await checkUpload(expected, data);
  await checkBigZip();
  checkSmallThings();
  checkLanguage(same);
  await checkTrends(same);
  await checkBalance(same);
  checkTiming(same);
  await checkStyle(same);
  await checkWarmth(same);
  await checkFriction(same);
  await checkTopics(same);
  await checkChanges(same);
}

/* ---------- game ---------- */
function checkGame(expected, stats, tieStats) {
  const want = expected.main_chat, them = want.title;
  const isWord = q => q.text.includes(' say "');
  const wordOf = q => q.text.match(/"(.+)"/)[1];
  const start = q => q.text.split('"')[0].trim();

  const game = makeQuestions({ stats, them });
  same('Game: the 10 questions, in order', game.map(start), [
    'Who sends more messages?', 'How many messages did you send?', `How many messages did ${them} send?`,
    'How many times did you say', 'How many times did you say', 'How many times did you say', 'What is your busiest texting hour?',
    'Which emoji do you two use most?', 'Who replies faster?', 'Who starts more conversations?']);
  same('Game: answers match the known answers', [0, 1, 2, 6, 7, 8, 9].map(i => game[i].answer),
    ['them', want.messages.me, want.messages.them, want.busiest_hour.hour, want.top_emoji[0][0], 'me', 'me']);

  // Questions are random, so check many games.
  const problems = new Set();
  for (let i = 0; i < 300; i++) {
    const g = makeQuestions({ stats, them });
    if (g.length !== 10) problems.add(`${g.length} questions`);
    if (new Set(g.map(q => q.text)).size !== g.length) problems.add('the same question twice');
    if (g.reduce((sum, q) => sum + points(q, q.answer), 0) !== 1000) problems.add('perfect game is not 1000 points');
    for (const q of g) {
      if (q.type === 'number' && !(q.answer >= q.min && q.answer <= q.max)) problems.add(`answer not on the slider: ${q.text}`);
      if (q.type === 'choice' && q.options.filter(o => o.value === q.answer).length !== 1) problems.add(`answer not in the options: ${q.text}`);
      if (isWord(q) && want.words.me[wordOf(q)] !== undefined && want.words.me[wordOf(q)] !== q.answer) problems.add(`wrong word count: ${q.text}`);
    }
  }
  same('Game: 300 random games are fair', [...problems], []);
  same('Game: no questions about followers', game.filter(q => /follow|@/.test(q.text)), []);

  const small = makeQuestions({ stats: tieStats, them: 'Ivan' }).map(start);
  same('Skipping: ties and missing data are not asked', small.filter(t => /more messages|emoji|faster/.test(t)), []);
  same('Skipping: a very small chat gives a shorter game', small.length, 7);

  const tiedEmoji = makeQuestions({ stats: { ...stats, topEmoji: [['❤', 5], ['😂', 5]] }, them });
  same('Skipping: a tie for top emoji is not asked', [tiedEmoji.length, tiedEmoji.some(q => /emoji/.test(q.text))], [10, false]);

  const n = { type: 'number', answer: 100, step: 1 };
  same('Points: closer guesses get more', [100, 90, 110, 50, 0, 200, 900].map(g => points(n, g)), [100, 90, 90, 50, 0, 0, 0]);
  same('Points: closest slider step counts as exact', points({ type: 'number', answer: 1234, step: 10 }, 1230), 100);
  const h = { type: 'number', hour: true, answers: [23] };
  same('Points: hours go around midnight', [23, 0, 22, 1, 12].map(g => points(h, g)), [100, 75, 75, 50, 0]);
  same('Points: any of the tied busiest hours is right', points({ ...h, answers: [9, 21] }, 21), 100);
  same('Points: choices give 100 or 0', ['me', 'them'].map(g => points({ type: 'choice', answer: 'me' }, g)), [100, 0]);
  same('Hour label at midnight', hourLabel(23), '23:00–0:00');
  same('Emoji are shown in colour', [showEmoji('❤'), showEmoji('😂')], ['❤\uFE0F', '😂']);
}

async function checkUpload(expected, data) {
  const parts = await Promise.all([loadZip('fake-export-part-1.zip'), loadZip('fake-export-part-2.zip')]);
  const steps = [];
  const joined = await readExport(parts, p => steps.push(p));
  same('Two parts: same chats as the full export', joined.chats.map(c => [c.id, c.messages]), data.chats.map(c => [c.id, c.messages]));
  same('Two parts: same followers', followStats(joined), followStats(data));
  same('Progress ends at 100%', steps.at(-1), 1);

  const chats = playableChats(data, expected.me);
  same('Chats to pick: no groups, no tiny chats', chats.map(c => c.them), [expected.main_chat.title, expected.tie_chat.title]);
  same('Who are you: names to choose from', possibleMe(data)[0], expected.me);

  const problem = files => readExport(files).then(() => 'no error', e => (e instanceof ExportError ? e.message : `unexpected: ${e}`));
  const whole = await parts[0].arrayBuffer();
  const errors = {
    'HTML format': [[await loadZip('fake-export-html.zip')], 'choose JSON'],
    'followers in HTML format': [[await loadZip('fake-export-followers-html.zip')], 'choose JSON'],
    'not a zip': [[new File(['x'], 'photo.jpg')], 'not a zip file'],
    'unfinished download': [[new File([whole.slice(0, whole.byteLength / 2)], 'half.zip')], 'could not be opened'],
    'zip without chats or followers': [[await emptyZip()], 'no chats or followers'],
  };
  for (const [name, [files, words]] of Object.entries(errors)) {
    const message = await problem(files);
    same(`Clear error: ${name}`, message.includes(words) ? words : message, words);
  }
}

/* ---------- followers ---------- */
async function checkFollowers(want, data) {
  const day = ms => (ms ? new Date(ms).toISOString().slice(0, 10) : null);
  const rows = people => findPeople(people, '', 'name').map(p => [p.name, day(p.ms)]);
  const compare = (label, stats) => {
    same(`${label}: totals`, [stats.followers, stats.following, stats.mutual.length], [want.followers, want.following, want.mutual.length]);
    same(`${label}: don't follow me back`, rows(stats.dontFollowMe), want.dont_follow_me);
    same(`${label}: I don't follow back`, rows(stats.iDontFollow), want.i_dont_follow);
    same(`${label}: mutual`, rows(stats.mutual), want.mutual);
  };
  const stats = followStats(data);
  compare('Followers in the full export', stats);

  const only = await readExport([await loadZip('fake-export-followers.zip')]);
  same('Followers-only export: works without chats', only.chats, []);
  compare('Followers-only export', followStats(only));

  const names = (search, sort) => findPeople(stats.dontFollowMe, search, sort).map(p => p.name.replace('fake.', ''));
  same('Followers: sort by name', names('', 'name'), ['brand', 'cafe', 'museum', 'runner', 'singer']);
  same('Followers: newest first, unknown dates last', names('', 'newest'), ['singer', 'cafe', 'museum', 'brand', 'runner']);
  same('Followers: oldest first, unknown dates last', names('', 'oldest'), ['brand', 'museum', 'cafe', 'singer', 'runner']);
  same('Followers: search ignores case, spaces and @', [names(' @FAKE.s', 'name'), names('nobody', 'name')], [['singer'], []]);

  const zip = new ZipWriter(new BlobWriter());
  await zip.add('connections/followers_and_following/followers_1.json', new TextReader(JSON.stringify([
    { string_list_data: [{ href: 'https://www.instagram.com/only.link', timestamp: 1700000000 }] },
    { timestamp: 1700000000, label_values: [{ label: 'Username', value: 'New.Shape' }] },
  ])));
  const half = await readExport([new File([await zip.close()], 'half.zip')]);
  same('Followers: other known file shapes are read', [...half.followers], [['only.link', 1.7e12], ['new.shape', 1.7e12]]);
  same('Followers: one list is not enough to compare', followStats(half), null);
}

async function emptyZip() {
  const zip = new ZipWriter(new BlobWriter());
  await zip.add('media/note.txt', new TextReader('nothing here'));
  return new File([await zip.close()], 'other.zip');
}

// A zip with a 40 MB "video": the video must not be read. Also a damaged file, and a chat split over two zips.
async function checkBigZip() {
  const path = n => `your_instagram_activity/messages/inbox/anna_1/message_${n}.json`;
  const chat = (ms, content) => JSON.stringify({ title: 'Anna', participants: [{ name: 'Anna' }, { name: 'Me' }],
    messages: [{ sender_name: 'Anna', timestamp_ms: ms, content }] });
  const makeZip = async files => {
    const zip = new ZipWriter(new BlobWriter('application/zip'));
    for (const [name, reader, options] of files) await zip.add(name, reader, options);
    return zip.close();
  };
  const big = await makeZip([
    [path(1), new TextReader(chat(2000, 'second'))],
    ['media/big.mp4', new BlobReader(new Blob([new Uint8Array(40e6)])), { level: 0 }],
    [path(3), new TextReader('{ damaged')],
  ]);
  const other = await makeZip([[path(2), new TextReader(chat(1000, 'first'))]]);

  let bytesRead = 0;
  const realSlice = Blob.prototype.slice;
  let result;
  try {
    Blob.prototype.slice = function (start = 0, end = this.size, type) {
      const part = realSlice.call(this, start, end, type);
      bytesRead += part.size;
      return part;
    };
    result = await readExport([big, other]);
  } finally {
    Blob.prototype.slice = realSlice;
  }
  same(`Big zip: photos and videos are skipped (read ${Math.round(bytesRead / 1024)} KB of ${Math.round(big.size / 1e6)} MB)`,
    bytesRead > 0 && bytesRead < 1e6, true);
  same('Chat split over two zips: joined in time order', result.chats.map(c => c.messages.map(m => m.text)), [['first', 'second']]);
  same('Damaged file: reported, not ignored', result.unreadable, [path(3)]);
}

function checkSmallThings() {
  same('Encoding: broken Cyrillic is fixed', fixText('\u00d0\u00b4\u00d0\u00b0'), 'да');
  same('Encoding: normal text is not changed', [fixText('да'), fixText('café')], ['да', 'café']);

  same('Words: no links, any case, both apostrophes', wordsIn('Кафе https://a.bg/кафе don’t "OK"'), ['кафе', "don't", 'ok']);
  const common = ['the', 'това', 'защото', 'tova', 'zashtoto', 'za6toto', 'zastoto', 'kakvo', 'много', 'mnogo', 'хахаха', 'hahaha', '2026'];
  same('Common words: English and Bulgarian, all spellings', common.filter(w => !isCommonWord(w)), []);
  const special = ['кафе', 'kafe', 'утре', 'utre', 'library', 'обичам', 'обичам', 'love', 'море'];
  same('Common words: interesting words stay', special.filter(isCommonWord), []);

  same('Emoji: hearts, flags, skin tones and families', emojiIn('❤️❤ 🇧🇬 👍🏽 👨‍👩‍👧 ©2026 #1'), ['❤', '❤', '🇧🇬', '👍🏽', '👨‍👩‍👧']);

  const type = (content, extra) => messageType({ content, ...extra });
  same('Notices are not messages',
    [type('Liked a message'), type('Reacted 👍 to your message '), type('Хареса съобщение'), type('Реагира с ❤️ на съобщението ви'),
      type('Ani started a video call'), type('Audio call ended'), type('You unsent a message'), type(undefined)],
    ['reaction notice', 'reaction notice', 'reaction notice', 'reaction notice', 'call', 'call', 'unsent', 'empty']);
  same('Normal texts that look like notices are messages',
    [type('Liked a message you sent me yesterday'), type('Хареса ми!'), type('the call ended, sorry'), type('he unsent a message?')],
    ['text', 'text', 'text', 'text']);

  const from = (sender, content) => messageType({ sender_name: sender, content });
  const MARIA = 'Мария Тестова';
  same('Notices that start with the name of the sender',
    ['изпрати прикачен файл.', 'започна видеочат', 'пропусна аудиообаждане от вас', 'хареса съобщение', 'реагира с 😂 на съобщението ви', 'отмени изпращането на съобщение', 'промени темата на Любов', 'changed the theme to Love.', 'liked a message']
      .map(rest => from(MARIA, `${MARIA} ${rest}`)),
    ['share', 'call', 'call', 'reaction notice', 'reaction notice', 'unsent', 'notice', 'notice', 'reaction notice']);
  same('Bulgarian notices without a name', ['Видеочатът приключи', 'Аудио разговорът приключи.', 'Пропуснато видеообаждане', 'Реагира с 👍 на съобщението ти'].map(t => from(MARIA, t)),
    ['call', 'call', 'call', 'reaction notice']);
  same('Normal texts with the same words are still messages',
    ['изпрати ми снимка', 'видя ли съобщението ми', 'реагира зле на съобщението ти', 'хареса ли ти съобщението', 'разговорът приключи', 'Иван Тестов ми изпрати файл', `${MARIA} съм аз`, `${MARIA} is my full name`, 'who changed the theme', 'пропуснах обаждане от мама', 'видеото свърши']
      .filter(t => from(MARIA, t) !== 'text'), []);

  const at = (iso, sender, text = 'x') => ({ ms: Date.parse(iso), sender, text });
  const gap = chatStats({ messages: [at('2026-01-05T08:00Z', 'A'), at('2026-01-05T14:00Z', 'B'), at('2026-01-05T20:00:01Z', 'B')] }, 'A');
  same('Exactly 6 h is a reply, more is a new conversation',
    [gap.medianReplySeconds, gap.conversationStarts], [{ me: null, them: 21600 }, { me: 1, them: 1 }]);
  const clocks = chatStats({ messages: ['28', '29', '30'].map(d => at(`2026-03-${d}T10:00Z`, 'A')) }, 'A');
  same('Streak continues when the clocks change', clocks.longestStreakDays, 3);

  // Date slicer: a chat over midnight, cut at midnight.
  const night = { messages: [at('2026-01-05T20:00Z', 'A', 'кафе'), at('2026-01-05T21:59Z', 'B'), at('2026-01-05T22:01Z', 'A', 'море'), at('2026-01-09T10:00Z', 'B')] };
  const midnight = new Date(2026, 0, 6).getTime();
  const [whole, before, after] = [{}, { to: midnight }, { from: midnight }].map(range => chatStats(night, 'A', range));
  same('Dates: both parts together give all messages', [whole.messages, before.messages, after.messages],
    [{ me: 2, them: 2 }, { me: 1, them: 1 }, { me: 1, them: 1 }]);
  same('Dates: first and last day follow the range', [before.firstDay, before.lastDay, after.firstDay, after.lastDay],
    ['2026-01-05', '2026-01-05', '2026-01-06', '2026-01-09']);
  same('Dates: a reply after the cut is still a reply, not a new conversation',
    [after.medianReplySeconds.me, after.conversationStarts], [120, { me: 0, them: 1 }]);
  same('Dates: words only from the range', [...after.wordCount.me.keys()], ['море']);
  same('Dates: nothing in the range', chatStats(night, 'A', { from: new Date(2026, 0, 7).getTime(), to: new Date(2026, 0, 8).getTime() }), null);
  const quiet = chatStats({ messages: [at('2025-11-10T10:00Z', 'A'), at('2026-02-10T10:00Z', 'A')] }, 'A');
  same('Months without messages show as 0', quiet.months, [['2025-11', 1], ['2025-12', 0], ['2026-01', 0], ['2026-02', 1]]);
}

const summary = document.querySelector('#summary');
try {
  await run();
  summary.textContent = failed ? `❌ ${failed} failed, ${passed} passed` : `✅ All ${passed} tests passed`;
} catch (error) {
  console.error(error);
  summary.textContent = `❌ Stopped: ${error.message}`;
}
