// The "Deeper trends" screen.
import { el } from './dom.js';
import { duration } from './game.js';
import { showEmoji } from './text.js';
import { tenseMoments } from './friction.js';
import { findTrends } from './trends.js';

const $ = id => document.getElementById(id);
const number = n => n.toLocaleString('en-US');
const day = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/* ---------- run in the background ---------- */
let worker = null;

/** Results are for the whole chat. Starting again stops the run before it. */
export async function showTrends(chat, me) {
  worker?.terminate();
  worker = null;
  $('trends-progress').value = 0;
  $('trends-progress').hidden = false;
  $('trends-status').textContent = 'Reading your chat…';
  $('trends-results').replaceChildren();
  const run = showTrends.run = Symbol('run');
  const progress = part => { if (run === showTrends.run) $('trends-progress').value = part; };

  const messages = chat.messages.map(m => ({ ms: m.ms, who: m.sender === me ? 'me' : 'them', type: m.type, text: m.text }));
  let trends = null;
  try {
    trends = await inWorker(messages, progress).catch(error => {
      console.warn('No worker, running on the page instead.', error);
      return findTrends(messages, progress);
    });
  } catch (error) { console.error(error); }
  if (run !== showTrends.run) return;
  $('trends-progress').hidden = true;
  $('trends-status').textContent = trends ? '' : 'Something went wrong while reading this chat.';
  if (trends) $('trends-results').append(findingsCard(trends.changes, chat.them), changesCard(trends.changes, chat.them), languageCard(trends.language, chat.them), balanceCard(trends.balance, chat.them), timingCard(trends.timing, chat.them),
    switchingCard(trends.switching, chat.them), styleCard(trends.style, chat.them),
    topicsCard(trends.topics, chat.them), warmthCard(trends.warmth, chat.them),
    frictionCard(trends.friction, messages, chat));
}

// The worker starts from code made by this page, not from a file. Only then does the page's privacy rule
// (see index.html), which blocks sending data, also cover the worker.
function inWorker(messages, onProgress) {
  return new Promise((resolve, reject) => {
    const file = new URL('./trends-worker.js', import.meta.url).href;
    const code = `import(${JSON.stringify(file)}).then(() => postMessage({ ready: true }), e => postMessage({ error: String(e) }));`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    worker = new Worker(url, { type: 'module' });
    const stop = () => { worker?.terminate(); worker = null; URL.revokeObjectURL(url); };
    worker.addEventListener('message', ({ data }) => {
      if (data.ready) return worker.postMessage(messages);
      if (data.progress !== undefined) return onProgress(data.progress);
      stop();
      data.error ? reject(new Error(data.error)) : resolve(data.result);
    });
    worker.addEventListener('error', event => { stop(); reject(new Error(event.message || 'The worker did not start')); });
  });
}

/* ---------- the 5 most unusual findings ---------- */
const FINDINGS = {
  messages: ({ up, value, rest }) => [up ? 'More messages than usual' : 'Fewer messages than usual', `${perDay(value)} messages a day, ${perDay(rest)} the rest of the time.`],
  share: ({ up, value, rest }, them) => [`${up ? 'You' : them} wrote a bigger part than usual`, mostly(up, value, rest, 'of the messages')],
  starts: ({ up, value, rest }, them) => [`${up ? 'You' : them} started more conversations than usual`, mostly(up, value, rest, 'of the conversations')],
  reply: ({ who, up, value, rest }, them) => [`${name(who, them)} replied ${up ? 'slower' : 'faster'} than usual`, `Usually after ${duration(value)}, ${duration(rest)} the rest of the time.`],
  warm: ({ who, up, value, rest }, them) => [`${up ? 'More' : 'Fewer'} warm messages from ${toName(who, them)}`, `${percent(value)} of the messages, ${percent(rest)} the rest of the time.`],
  hard: ({ who, up, value, rest }, them) => [`${up ? 'More' : 'Fewer'} hard messages from ${toName(who, them)}`,
    `${percent(value)} of the messages, ${percent(rest)} the rest of the time.${up ? ' Possible innocent explanation: it can be jokes, or stress that has nothing to do with the two of you.' : ''}`],
  topic: ({ theme, up, value, rest }) => [`${up ? 'More' : 'Less'} about: ${theme}`, `${percent(value)} of the messages, ${percent(rest)} the rest of the time.`],
  day: ({ value, next, rest }) => ['One very busy day', `${number(value)} messages. The next busiest day had ${number(next)}, and a usual day has ${number(Math.round(rest))}.`],
  silence: ({ who, value, next }, them) => ['One very long silence', `${wait(value)}. The next longest was ${wait(next)}. ${name(who, them)} wrote first after it.`],
};
const toName = (who, them) => (who === 'me' ? 'you' : them);
const perDay = n => (n < 10 ? n.toFixed(1) : number(Math.round(n)));
const mostly = (up, value, rest, what) => `${percent(up ? value : 1 - value)} ${what}, ${percent(up ? rest : 1 - rest)} the rest of the time.`;
const SAMPLES = { starts: 'conversations', reply: 'replies', day: 'days', silence: 'silences' };

function findingsCard(changes, them) {
  const card = el('div', 'card', el('h2', '', 'What stands out most'));
  if (!changes.enough) return notEnough(card, changes);
  const { findings, from, to } = changes;
  card.append(el('p', 'small', `Each part of this chat is compared only with the rest of it, ${day(from)} – ${day(to)}. Never with other people.`));
  if (findings.length < 5) card.append(el('p', '', findings.length ? `Only ${findings.length} ${findings.length === 1 ? 'thing stands' : 'things stand'} out clearly.` : 'Nothing stands out clearly. This chat was steady.'));
  card.append(el('ol', 'findings', ...findings.map(f => {
    const [title, text] = FINDINGS[f.key](f, them);
    return el('li', '', el('h3', '', title), el('b', '', f.period ? periodName(changes.unit, f.period) : day(f.ms)), el('p', '', text),
      el('p', 'small', `${number(f.sample)} ${SAMPLES[f.key] || 'messages'} · ${f.confidence} confidence`),
      f.examples.length ? quotes('Show examples', f.examples, them) : '');
  })), el('p', 'small', 'Unusual does not mean good or bad. Holidays, exams, work or more time together can be the reason. Pressing "Not relevant" under Friction does not change this list.'));
  return card;
}
const notEnough = (card, { count, needed, short }) => {
  card.append(el('p', '', short ? 'Not enough data. This needs at least 2 periods with 30 messages each, for example 2 weeks.' : `Not enough data. This needs ${needed} messages, and this chat has ${count}.`));
  return card;
};

/* ---------- change over time ---------- */
// Title, what it means, how to write a number, and words for more and less.
const OVER = {
  messages: ['Messages a day', '', perDay, ['more', 'fewer']],
  reply: ['Usual reply time', 'Half of the replies are faster.', seconds => duration(seconds), ['slower', 'faster']],
  starts: ['Starts the conversation', 'First to write after more than 6 hours of silence.', share => percent(share), ['more often', 'less often']],
  warm: ['Warm messages', 'Everything counted under Warmth.', share => percent(share), ['more often', 'less often']],
  hard: ['Hard messages', 'Harsh words, blame, "always" and "never", pressure, not caring.', share => percent(share), ['more often', 'less often']],
};

function changesCard(changes, them) {
  const card = el('div', 'card changes', el('h2', '', 'Change over time'));
  if (!changes.enough) return notEnough(card, changes);
  const { unit, periods, over } = changes;
  card.append(el('p', 'small', 'Second half of the time compared with the first half.'), legend(them));
  for (const [key, [title, meaning, write, [more, less]]] of Object.entries(OVER)) {
    const { me, them: other } = over[key];
    const trend = t => ({ more, less, same: 'about the same' }[t] || 'too few to compare');
    const lines = periods.map((p, at) => [periodName(unit, p), { me: me.values[at], them: other.values[at] }]);
    card.append(el('div', 'language', el('h3', '', title), meaning && el('p', 'small', meaning),
      el('p', '', `You: ${trend(me.trend)}. ${them}: ${trend(other.trend)}.`),
      el('details', '', el('summary', '', `Show by ${PERIODS[unit]}`), times(lines, them, write))));
  }
  card.append(el('p', 'small', 'Periods with too few messages, replies or conversations are left out.'));
  return card;
}

/* ---------- language ---------- */
const TITLES = {
  'Bulgarian, cyrillic': 'Bulgarian, Cyrillic letters', 'Bulgarian, latin': 'Bulgarian, Latin letters',
  mixed: 'Mixed in one message', unknown: 'Not sure',
};

function languageCard(language, them) {
  const { enough, needed, count, total, noWords, confidence, groups, unsupported, bothSpellings } = language;
  const card = el('div', 'card', el('h2', '', 'Languages'));
  if (!enough) {
    card.append(el('p', '', `Not enough data. This needs ${needed} messages with words, and this chat has ${count}.`));
    return card;
  }
  card.append(
    el('p', 'small', `${number(count)} messages with words · ${confidence} confidence`),
    legend(them),
    ...groups.map(g => row(TITLES[g.name] || g.name, g, total, them, 'Show examples', g.examples.map(m => [m]))));
  if (bothSpellings.length) card.append(el('h3', '', 'Same word, both spellings'),
    el('ul', 'pairs', ...bothSpellings.map(({ cyrillic, latin }) => el('li', '', `${spelled(cyrillic)} = ${spelled(latin)}`))));
  if (unsupported.length) card.append(el('p', 'small',
    `Word trends work only for Bulgarian and English, so they will skip messages in: ${unsupported.join(', ')}. Counts and times still include them.`));
  card.append(el('p', 'small',
    `${number(noWords)} messages without words, like photos, emoji or "haha", are left out. Languages are found with word lists, so short messages can be wrong.`));
  return card;
}
const spelled = words => words.slice(0, 3).map(([word, n]) => `${word} (${number(n)})`).join(', ');

/* ---------- balance ---------- */
// Title, what it means, and the name of its examples.
const BALANCE = {
  messages: ['Messages', ''],
  words: ['Words', ''],
  starts: ['Starts the conversation', 'First to write after more than 6 hours of silence.', 'Show first messages'],
  ends: ['Writes last', 'The last message before more than 6 hours of silence.', 'Show last messages'],
  doubles: ['Double-texting', 'Writes again without a reply, 1 to 24 hours later.', 'Show examples'],
  asked: ['Questions asked', 'Messages with "?", or that start like a question.', 'Show questions'],
  replied: ['Questions that got a reply', 'The other person wrote something within 24 hours. It may not answer the question.', 'Show questions without a reply'],
};

function balanceCard(balance, them) {
  const card = el('div', 'card', el('h2', '', 'Balance'));
  if (!balance.messages.confidence) {
    card.append(el('p', '', `Not enough data. This needs 30 messages, and this chat has ${balance.count}.`));
    return card;
  }
  card.append(el('p', 'small', `${number(balance.count)} messages, ${day(balance.from)} – ${day(balance.to)}`), legend(them));
  for (const [key, [title, meaning, button]] of Object.entries(BALANCE)) {
    const { n, of, sample, unit, confidence, examples } = balance[key];
    const rate = key === 'replied';
    if (!confidence) {
      card.append(el('div', 'language', el('h3', '', title), el('p', 'small',
        `Not enough data: ${rate ? `needs 10 questions from each person, you asked ${of.me} and ${them} asked ${of.them}` : `needs ${key === 'words' ? 30 : 10}, found ${sample}`}.`)));
      continue;
    }
    card.append(row(title, n, of, them, button, examples, { rate, notes: [meaning, `${number(sample)} ${unit} · ${confidence} confidence`] }));
  }
  card.append(el('p', 'small', 'Calls, reactions and deleted messages are not counted, so a question answered that way looks like one without a reply. A long pause can simply be sleep or work.'));
  return card;
}

/* ---------- timing ---------- */
const PARTS = Array.from({ length: 8 }, (_, i) => `${i * 3}–${i * 3 + 3} h`);
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hour = h => `${String(h).padStart(2, '0')}:00`;
const name = (who, them) => (who === 'me' ? 'You' : them);

function timingCard({ sleep, all, awake, silences }, them) {
  const card = el('div', 'card', el('h2', '', 'Timing'), legend(them), el('h3', '', 'Usual reply time'));
  if (all.confidence) {
    const box = el('div');
    if (awake?.confidence) {
      const buttons = [['All hours', all], ['Without sleep', awake]].map(([title, times]) => {
        const button = el('button', '', title);
        button.addEventListener('click', () => draw(times));
        return [button, times];
      });
      const draw = times => {
        for (const [button, own] of buttons) button.setAttribute('aria-pressed', own === times);
        box.replaceChildren(...replyTimes(times, them, times === awake && sleep));
      };
      card.append(el('div', 'tabs two', ...buttons.map(([button]) => button)));
      draw(all);
    } else {
      box.append(...replyTimes(all, them), el('p', 'small', 'Likely sleep hours are not clear in this chat, so only all hours are shown.'));
    }
    card.append(box);
  } else card.append(el('p', 'small', `Not enough data: needs 10 replies from each person, you have ${all.n.me} and ${them} has ${all.n.them}.`));
  card.append(...silenceParts(silences, them));
  return card;
}

function replyTimes({ n, usual, confidence, parts, weekdays, examples }, them, sleep) {
  const hidden = sleep && `Leaves out replies where the wait touched likely sleep hours: ${['me', 'them'].map(who =>
    `${name(who, them)} ${hour(sleep[who].from)}–${hour(sleep[who].to)}`).join(', ')}. This is a guess from when each person writes least.`;
  const notes = ['Half of the replies are faster. A reply after more than 6 hours counts as a new conversation.', hidden,
    `${number(n.me)} replies from you, ${number(n.them)} from ${them} · ${confidence} confidence`];
  return [...notes.filter(Boolean).map(text => el('p', 'small', text)),
    times([['', usual]], them), quotes('Show typical replies', examples, them),
    el('h3', '', 'By time of day'), el('p', 'small', 'When the message came. Times with fewer than 10 replies are left out.'), times(parts.map((t, i) => [PARTS[i], t]), them),
    el('h3', '', 'By weekday'), times(weekdays.map((t, i) => [WEEKDAYS[i], t]), them)];
}

// Two bars per line, one for each person. The longest bar is the slowest time in this group.
function times(all, them, write = duration) {
  const lines = all.filter(([, t]) => t.me !== null || t.them !== null);
  if (!lines.length) return el('p', 'small', 'Not enough data in any group.');
  const slowest = Math.max(...lines.flatMap(([, t]) => [t.me, t.them]));
  return el('div', 'times', ...lines.map(([label, t]) => el('div', label ? 'time' : 'time one', label ? el('b', '', label) : '', el('div', '', ...['me', 'them'].map(who => {
    const fill = el('i', who);
    fill.style.width = `${t[who] === null ? 0 : Math.max(1, (100 * t[who]) / (slowest || 1))}%`;
    return el('div', 'share wait', el('span', 'sr', `${name(who, them)}:`), el('div', 'rail', fill), el('span', '', t[who] === null ? '–' : write(t[who])));
  })))));
}

function silenceParts({ n, of, sample, confidence, longest }, them) {
  const title = 'Writes first after a long silence';
  if (!sample) return [el('h3', '', 'Long silences'), el('p', 'small', 'No silence of a day or more in this chat.')];
  const breaks = confidence ? row(title, n, of, them, '', [], { notes: ['A day or more without messages from either person.', `${number(sample)} silences · ${confidence} confidence`] })
    : el('div', 'language', el('h3', '', title), el('p', 'small', `Not enough data: needs 10 silences of a day or more, found ${sample}.`));
  return [breaks, el('h3', '', 'Longest silences'), ...longest.map(({ ms, brokenBy, pair }) => {
    const days = Math.floor(ms / (24 * 3600 * 1000));
    return quotes(`${number(days)} ${days === 1 ? 'day' : 'days'} from ${day(pair[0].ms)}. ${name(brokenBy, them)} wrote first.`, [pair], them);
  })];
}

/* ---------- language switching ---------- */
const SWITCHING = {
  switched: ['Switches language', 'A message in another language than their own message before it, in the same conversation. Messages with fewer than 2 clear words, or in mixed languages, are left out.', 'messages', 'Show switches'],
  followed: ['Follows the other person', 'When both wrote before the switch: it was to the language the other person had just used.', 'switches', 'Show examples'],
  funny: ['Switches with a laugh', 'The message with the new language also has laughter, like "haha" or 😂.', 'switches', 'Show examples'],
  affection: ['Switches with affection', 'The message with the new language also has affection, a heart or a nickname (see Warmth).', 'switches', 'Show examples'],
  friction: ['Switches with friction', 'The message with the new language is also in Friction, at the end of this page.', 'switches', 'Show examples'],
};

function switchingCard(switching, them) {
  const card = el('div', 'card', el('h2', '', 'Language switching'));
  if (switching.languages < 2) {
    card.append(el('p', '', 'Only one clear language in this chat, so there is nothing to compare.'));
    return card;
  }
  card.append(legend(them));
  for (const [key, [title, meaning, unit, button]] of Object.entries(SWITCHING)) {
    const { n, of, sample, confidence, examples, usual } = switching[key];
    if (!confidence) {
      card.append(el('div', 'language', el('h3', '', title), el('p', 'small', `Not enough data: needs 10 ${unit} from each person, you have ${number(of.me)} and ${them} has ${number(of.them)}.`)));
      continue;
    }
    const usually = who => `${usual.of[who] ? Math.round((100 * usual.n[who]) / usual.of[who]) : 0}%`;
    card.append(row(title, n, of, them, button, examples, { rate: true, notes: [meaning,
      usual && `In messages without a switch: you ${usually('me')}, ${them} ${usually('them')}.`, `${number(sample)} ${unit} · ${confidence} confidence`] }));
  }
  return card;
}

/* ---------- style ---------- */
function styleCard({ words, emoji, phrases, alike }, them) {
  return el('div', 'card', el('h2', '', 'Style'),
    ...signatureParts('Signature words', words, them, text => text),
    ...signatureParts('Signature emoji', emoji, them, showEmoji),
    ...phraseParts(phrases, them), ...alikeParts(alike));
}

function signatureParts(title, { sent, confidence, ...lists }, them, show) {
  const parts = [el('h3', '', title)];
  const what = title === 'Signature words' ? 'words' : 'emoji';
  if (!confidence) return [...parts, el('p', 'small', `Not enough data: needs 30 messages with ${what} from each person, you have ${sent.me} and ${them} has ${sent.them}.`)];
  parts.push(el('p', 'small', `Used at least 3 times more often by one person, on 3 or more days.${what === 'words' ? ' Other spellings and forms of a word count too.' : ''} ${number(sent.me + sent.them)} messages with ${what} · ${confidence} confidence`));
  for (const who of ['me', 'them']) {
    parts.push(el('p', 'who', el('i', who), name(who, them)));
    if (!lists[who].length) parts.push(el('p', 'small', 'Nothing stands out.'));
    for (const { text, n, examples } of lists[who])
      parts.push(quotes(`${show(text)}: ${who === 'me' ? `you ${number(n.me)}, ${them} ${number(n.them)}` : `${them} ${number(n.them)}, you ${number(n.me)}`}`, examples, them));
  }
  return parts;
}

function phraseParts(phrases, them) {
  const parts = [el('h3', '', 'Phrases you both use')];
  if (!phrases.length) return [...parts, el('p', 'small', 'Not enough data: no typical phrase was used 3 times or more by both.')];
  parts.push(el('p', 'small', 'Each of you used them at least 3 times. "First" means first in this export.'));
  for (const { text, n, firstBy, from, to, confidence, examples } of phrases) {
    const days = Math.floor((to - from) / (24 * 3600 * 1000));
    parts.push(quotes(`${text}: you ${number(n.me)}, ${them} ${number(n.them)}`, examples, them),
      el('p', 'small under', `First: ${name(firstBy, them)}, ${day(from)}. ${name(firstBy === 'me' ? 'them' : 'me', them)} ${days ? `${number(days)} ${days === 1 ? 'day' : 'days'} later` : 'less than a day later'}. ${confidence} confidence`));
  }
  return parts;
}

const ALIKE = {
  more: 'Your styles grew more alike.', less: 'Your styles grew less alike.', same: 'No clear change in how alike your styles are.',
};
function alikeParts({ confidence, size, needed, trend, parts }) {
  const title = el('h3', '', 'Do your styles grow alike?');
  if (!confidence) return [title, el('p', 'small', `Not enough data: needs ${needed} typical words from each person in each of 8 parts of the chat. The smallest part has ${size}.`)];
  return [title, el('p', '', ALIKE[trend]),
    el('p', 'small', `The chat in 8 equal parts. The number shows how many of 100 typical words and emoji are the same for both of you, spelled the same way. ${number(size)} words from each person in each part · ${confidence} confidence`),
    el('div', 'times', ...parts.map(({ share, from }) => {
      const fill = el('i', 'both');
      fill.style.width = `${100 * share}%`;
      return el('div', 'time part', el('b', '', day(from)), el('div', 'share wait', el('div', 'rail', fill), el('span', '', `${Math.round(100 * share)}`)));
    }))];
}

/* ---------- topics ---------- */
const PERIODS = { week: 'week', month: 'month', quarter: '3 months', half: 'half-year', year: 'year' };
const month = (ms, year) => new Date(ms).toLocaleDateString('en-GB', { month: 'short', ...(year && { year: 'numeric' }) });
function periodName(unit, { from, to }) {
  if (unit === 'week') return `Week from ${day(from)}`;
  if (unit === 'year') return String(new Date(from).getFullYear());
  return unit === 'month' ? month(from, true) : `${month(from)} – ${month(to - 1, true)}`;
}

function topicsCard({ enough, count, needed, unit, half, themes, periods, appeared, faded }, them) {
  const card = el('div', 'card', el('h2', '', 'Topics'));
  if (!enough) {
    card.append(el('p', '', `Not enough data. This needs ${needed} messages with words, and this chat has ${count}.`));
    return card;
  }
  card.append(el('p', 'small', 'How many of each person\'s messages have a word from the topic. One message can have several topics. Bars compare the two of you.'), legend(them));
  if (!themes.length) card.append(el('p', 'small', 'No topic was found in 10 messages or more.'));
  for (const { name: title, n, of, sample, confidence, examples } of themes)
    card.append(row(title, n, of, them, 'Show examples', examples, { rate: true, compare: true, notes: [`${number(sample)} messages · ${confidence} confidence`] }));

  card.append(el('h3', '', `By ${PERIODS[unit]}`), el('p', 'small', 'The 3 biggest topics, and words that stand out in this period.'));
  for (const p of periods) {
    const title = `${periodName(unit, p)}: `;
    if (!p.enough) { card.append(el('p', 'small', `${title}not enough data, ${number(p.count)} ${p.count === 1 ? 'message' : 'messages'}.`)); continue; }
    const topics = p.themes.map(t => `${t.name} ${percent(t.share)}`).join(', ') || 'no clear topic';
    card.append(p.examples.length ? quotes(title + topics, p.examples, them) : el('p', '', title + topics),
      el('p', 'small under', `${p.words.length ? `Words: ${p.words.join(', ')}. ` : ''}${number(p.count)} messages`));
  }
  card.append(...changedParts('Appeared', `Much more in the second half of the messages, from ${day(half)}.`, appeared, them, c => `first on ${day(c.first)}`),
    ...changedParts('Faded', 'Much more in the first half of the messages.', faded, them, c => `last on ${day(c.last)}`),
    el('p', 'small end', 'Topics come from word lists for Bulgarian and English, so some are missed, and a word can have another meaning. "Appeared" can also mean a season, like the sea in summer.'));
  return card;
}

function changedParts(title, meaning, { themes, words }, them, when) {
  const list = [...themes, ...words.map(w => ({ ...w, name: `"${w.name}"` }))];
  return [el('h3', '', title), el('p', 'small', list.length ? meaning : `${meaning} Nothing stands out.`),
    ...list.map(c => quotes(`${c.name}: ${number(c.halves[0])} → ${number(c.halves[1])} messages, ${when(c)} (${c.confidence} confidence)`, c.examples, them))];
}

/* ---------- warmth ---------- */
const WARMTH = {
  hearts: ['Hearts and kisses', 'Emoji like ❤️ 😘 🥰.'],
  affection: ['Affection', 'Like "обичам те", "липсваш ми", "hugs".'],
  nicknames: ['Nicknames', 'Like "мило" or "babe", only when used to call somebody.'],
  thanks: ['Thanks', 'Like "благодаря", "мерси", "thank you".'],
  praise: ['Compliments and praise', 'Like "много си сладка", "браво", "proud of you".'],
  support: ['Support', 'Like "ще се справиш", "успех", "take care".'],
  plans: ['Plans', 'Like "да се видим", "wanna go". We cannot know if they happened.'],
  apologies: ['Apologies', 'Like "извинявай", "сори", "my bad".'],
};

function warmthCard({ enough, of, middle, kinds, names, sarcastic }, them) {
  const card = el('div', 'card', el('h2', '', 'Warmth'));
  if (!enough) {
    card.append(el('p', '', `Not enough data. This needs 30 messages with words or emoji from each person, you have ${number(of.me)} and ${them} has ${number(of.them)}.`));
    return card;
  }
  card.append(el('p', 'small', 'How many of each person\'s messages have it. Bars compare the two of you.'), legend(them));
  for (const [key, [title, meaning]] of Object.entries(WARMTH)) {
    const { n, sample, confidence, change, examples } = kinds[key];
    if (!confidence) {
      card.append(el('div', 'language', el('h3', '', title), el('p', 'small', `${meaning} Not enough data: needs 10 messages, found ${sample}.`)));
      continue;
    }
    const used = key === 'nicknames' && ['me', 'them'].filter(who => names[who].length)
      .map(who => `${name(who, them)}: ${names[who].map(([word, times]) => `${word} (${number(times)})`).join(', ')}`).join('. ');
    card.append(row(title, n, of, them, 'Show examples', examples, { rate: true, compare: true,
      notes: [meaning, used, changeText(change, middle, them), `${number(sample)} messages · ${confidence} confidence`] }));
  }
  if (sarcastic.n) card.append(quotes(`${number(sarcastic.n)} left out, maybe sarcastic`, sarcastic.examples, them));
  card.append(el('p', 'small', 'Found with word lists for Bulgarian and English, so some messages are missed and some are wrong. Fewer warm words does not mean less warmth: people show it in different ways, and also outside this chat.'));
  return card;
}

/* ---------- friction ---------- */
// Title, what it means, and an innocent explanation.
const FRICTION = {
  insults: ['Harsh words', 'Like "много си глупава", "млъкни", "you are so annoying".', 'Close people often say this as a joke, or in a bad moment they regret.'],
  blame: ['Blame', 'Like "заради теб", "ти си виновен", "your fault".', 'It can be about something small, or said as thanks or as a joke.'],
  absolutes: ['"Always" and "never"', 'Like "ти винаги", "you never".', 'People often say "always" when they mean "often", and it can be about something nice.'],
  pressure: ['Pressure to answer or act', 'Like "отговори ми", "last chance", "pick up the phone".', 'It can be urgent for a good reason, like a meeting, a ticket or worry.'],
  guilt: ['Talk about not caring', 'Like "не ти пука", "if you loved me".', 'It can be an honest way to say "I feel hurt".'],
  asking: ['Asks where, who or with whom', 'Like "с кого си", "къде беше", "who is he".', 'Mostly this is normal interest, planning or worry.'],
  repeated: ['Asks again without a reply', 'Two or more questions in a row, at least 10 minutes apart, with no reply between them.', 'The other person can be asleep, at work, driving or without internet.'],
};
const MIN_FLAGS = 5, AT_ONCE = 5;
const ignoredIn = new WeakMap(); // chat -> what the user marked "Not relevant". Only in memory: gone when the page closes.

function frictionCard({ of, kinds, jokes, kindMessages }, messages, chat) {
  const { them } = chat;
  const card = el('div', 'card', el('h2', '', 'Friction'));
  if (Math.min(of.me, of.them) < 30) {
    card.append(el('p', '', `Not enough data. This needs 30 messages with words or emoji from each person, you have ${number(of.me)} and ${them} has ${number(of.them)}.`));
    return card;
  }
  if (!ignoredIn.has(chat)) ignoredIn.set(chat, new Set());
  const ignored = ignoredIn.get(chat);
  const open = new Set(), shown = {};
  const body = el('div');
  const list = places => places.map(i => messages[i]);
  const left = kind => kinds[kind].filter(f => !ignored.has(`${kind} ${f.i}`));

  // A group of flags that can be opened. Every flag has its own button.
  const flags = (key, title, items, draw) => {
    const box = quotes(title, [], them);
    box.dataset.key = key;
    box.open = open.has(key);
    box.addEventListener('toggle', () => (box.open ? open.add(key) : open.delete(key)));
    const some = items.slice(0, shown[key] || AT_ONCE);
    box.append(...some.map(item => {
      const button = el('button', 'link', 'Not relevant');
      button.addEventListener('click', () => { ignored.add(item.key); redraw(key); });
      return el('div', 'example', ...draw(item), button);
    }));
    if (some.length < items.length) {
      const more = el('button', 'link', `Show more (${number(items.length - some.length)} left)`);
      more.addEventListener('click', () => { shown[key] = some.length + AT_ONCE; redraw(key, some.length); });
      box.append(more);
    }
    return box;
  };

  // focus: the group that was used. The keyboard and screen readers stay where they were.
  const redraw = (key, at = 0) => {
    const parts = Object.entries(FRICTION).map(([kind, [title, meaning, innocent]]) => {
      const now = left(kind);
      if (now.length < MIN_FLAGS) return el('div', 'language', el('h3', '', title), el('p', 'small', `${meaning} Not enough data for a pattern: needs ${MIN_FLAGS}, found ${now.length}.`));
      const n = { me: now.filter(f => f.who === 'me').length, them: now.filter(f => f.who === 'them').length };
      const block = row(title, n, of, them, '', [], { rate: true, compare: true,
        notes: [meaning, `Possible innocent explanation: ${innocent}`, `${number(now.length)} times · ${now.length < 30 ? 'low' : 'medium'} confidence`] });
      block.append(flags(kind, 'Show messages, newest first', now.map(f => ({ ...f, key: `${kind} ${f.i}` })).reverse(), f => list(f.list).map(m => quote(m, them))));
      return block;
    });
    const still = Object.fromEntries(Object.keys(kinds).map(kind => [kind, left(kind)]));
    const moments = tenseMoments(messages, still, kindMessages).map(m => ({ ...m, key: `moment ${m.list[0]}` })).filter(m => !ignored.has(m.key));
    parts.push(...momentParts(moments, messages, them, flags));
    if (jokes.length) parts.push(quotes(`${number(jokes.length)} left out, probably jokes or kind`, jokes.slice(-AT_ONCE).reverse().map(list), them));
    if (ignored.size) {
      const undo = el('button', 'link', `Bring back ${number(ignored.size)} marked "Not relevant"`);
      undo.addEventListener('click', () => { ignored.clear(); redraw(); card.querySelector('h2').focus(); });
      parts.push(undo);
    }
    body.replaceChildren(...parts);
    const box = key && [...body.querySelectorAll('details')].find(d => d.dataset.key === key);
    if (box) (box.querySelectorAll('.example button')[at] || box.querySelector('summary')).focus();
    else if (key) card.querySelector('h2').focus({ preventScroll: true }); // the group is gone, it had too few left
  };

  card.querySelector('h2').tabIndex = -1;
  card.append(el('p', 'small', 'Messages that can feel hard. This describes messages, not people: it cannot see tone, jokes or what happened outside the chat. Press "Not relevant" to leave one out. That is forgotten when you close the page.'),
    legend(them), body, el('p', 'small', 'Found with word lists for Bulgarian and English, so some messages are missed and some are wrong. Percent of each person\'s messages. Bars compare the two of you.'));
  redraw();
  return card;
}

function momentParts(moments, messages, them, flags) {
  const parts = [el('h3', '', 'Tense moments'), el('p', 'small',
    '3 or more hard messages, each within 2 hours of the one before. "Back to normal" is 10 messages in a row without one, from both of you.')];
  if (!moments.length) return [...parts, el('p', 'small', 'None found in this chat.')];
  const waits = moments.map(m => m.calm).filter(ms => ms !== null).sort((a, b) => a - b);
  if (waits.length >= MIN_FLAGS) parts.push(el('p', 'small', `Usually back to normal after ${wait(waits[waits.length >> 1])}. ${number(waits.length)} moments · low confidence`));
  return [...parts, flags('moments', `Show ${number(moments.length)}, newest first`, [...moments].reverse(), ({ list, calm, kind }) => [
    el('p', 'small', `${day(messages[list[0]].ms)}: ${list.length} messages. ${calm === null ? 'The chat ends before it is back to normal.' : `Back to normal after ${wait(calm)}.`}`),
    ...list.slice(0, 6).map(i => quote(messages[i], them)),
    kind ? el('p', 'small', `First kind message after it: ${name(kind.who, them)}, after ${wait(kind.wait)}.`) : '',
    ...(kind ? [quote(messages[kind.i], them)] : []),
  ])];
}
const wait = ms => (ms < 48 * 3600000 ? duration(ms / 1000) : `${number(Math.floor(ms / (24 * 3600000)))} days`);

const CHANGE = { more: 'more often', less: 'less often', same: 'about the same' };
function changeText(change, middle, them) {
  const parts = ['me', 'them'].filter(who => change[who]).map(who =>
    `${who === 'me' ? 'you' : them} ${CHANGE[change[who].trend]} (${percent(change[who].from)} → ${percent(change[who].to)})`);
  return parts.length ? `Second half of the chat, from ${day(middle)}: ${parts.join(', ')}.` : '';
}

/* ---------- shared parts ---------- */
// Small numbers need a decimal: 0.4%, 2.3%, 14%.
const percent = share => `${share && share < 0.1 ? Math.max(0.1, 100 * share).toFixed(1) : Math.round(100 * share)}%`;
const legend = them => el('p', 'legend', el('span', '', el('i', 'me'), 'You'), el('span', '', el('i', 'them'), them));

// One bar for each person: n out of "of". Each example is a list of messages that belong together.
function row(title, n, of, them, button, examples, { notes = [], rate, compare } = {}) {
  const shares = Object.fromEntries(['me', 'them'].map(who => [who, of[who] ? n[who] / of[who] : 0]));
  const full = compare ? Math.max(shares.me, shares.them) || 1 : 1; // the width of a full bar
  const bar = who => {
    const share = shares[who];
    const fill = el('i', who);
    fill.style.width = `${(100 * share) / full}%`;
    const label = compare ? percent(share) : share && share < 0.01 ? '<1%' : `${Math.round(100 * share)}%`;
    return el('div', rate ? 'share rate' : 'share', el('span', 'sr', who === 'me' ? 'You:' : `${them}:`), el('div', 'rail', fill),
      el('b', '', label), el('span', '', rate ? `${number(n[who])}/${number(of[who])}` : number(n[who])));
  };
  return el('div', 'language', el('h3', '', title), ...notes.filter(Boolean).map(text => el('p', 'small', text)), bar('me'), bar('them'),
    examples.length ? quotes(button, examples, them) : '');
}
const quotes = (title, examples, them) => el('details', '', el('summary', '', title), ...examples.map(list => el('div', 'example', ...list.map(m => quote(m, them)))));
const quote = (m, them) => el('p', `quote ${m.who}`, el('span', 'small', `${m.who === 'me' ? 'You' : them}, ${day(m.ms)}, ${clock(m.ms)}`), m.text || `(${m.type || 'no text'})`);
const clock = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
