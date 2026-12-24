// The "Deeper trends" screen.
import { el } from './dom.js';
import { duration } from './game.js';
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
  if (trends) $('trends-results').append(languageCard(trends.language, chat.them), balanceCard(trends.balance, chat.them), timingCard(trends.timing, chat.them));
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
function times(all, them) {
  const lines = all.filter(([, t]) => t.me !== null || t.them !== null);
  if (!lines.length) return el('p', 'small', 'Not enough data: needs 10 replies in one group.');
  const slowest = Math.max(...lines.flatMap(([, t]) => [t.me, t.them]));
  return el('div', 'times', ...lines.map(([label, t]) => el('div', label ? 'time' : 'time one', label ? el('b', '', label) : '', el('div', '', ...['me', 'them'].map(who => {
    const fill = el('i', who);
    fill.style.width = `${t[who] === null ? 0 : Math.max(1, (100 * t[who]) / (slowest || 1))}%`;
    return el('div', 'share wait', el('span', 'sr', `${name(who, them)}:`), el('div', 'rail', fill), el('span', '', t[who] === null ? '–' : duration(t[who])));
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

/* ---------- shared parts ---------- */
const legend = them => el('p', 'legend', el('span', '', el('i', 'me'), 'You'), el('span', '', el('i', 'them'), them));

// One bar for each person: n out of "of". Each example is a list of messages that belong together.
function row(title, n, of, them, button, examples, { notes = [], rate } = {}) {
  const bar = who => {
    const share = of[who] ? n[who] / of[who] : 0;
    const fill = el('i', who);
    fill.style.width = `${100 * share}%`;
    const percent = share && share < 0.01 ? '<1%' : `${Math.round(100 * share)}%`;
    return el('div', rate ? 'share rate' : 'share', el('span', 'sr', who === 'me' ? 'You:' : `${them}:`), el('div', 'rail', fill),
      el('b', '', percent), el('span', '', rate ? `${number(n[who])}/${number(of[who])}` : number(n[who])));
  };
  return el('div', 'language', el('h3', '', title), ...notes.filter(Boolean).map(text => el('p', 'small', text)), bar('me'), bar('them'),
    examples.length ? quotes(button, examples, them) : '');
}
const quotes = (title, examples, them) => el('details', '', el('summary', '', title), ...examples.map(list => el('div', 'example', ...list.map(m =>
  el('p', `quote ${m.who}`, el('span', 'small', `${m.who === 'me' ? 'You' : them}, ${day(m.ms)}, ${clock(m.ms)}`), m.text || `(${m.type || 'no text'})`)))));
const clock = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
