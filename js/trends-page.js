// The "Deeper trends" screen.
import { el } from './dom.js';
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
  if (trends) $('trends-results').append(languageCard(trends.language, chat.them), balanceCard(trends.balance, chat.them));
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
  const quote = m => el('p', `quote ${m.who}`, el('span', 'small', `${m.who === 'me' ? 'You' : them}, ${day(m.ms)}, ${clock(m.ms)}`),
    m.text || `(${m.type || 'no text'})`);
  return el('div', 'language', el('h3', '', title), ...notes.filter(Boolean).map(text => el('p', 'small', text)), bar('me'), bar('them'),
    examples.length ? el('details', '', el('summary', '', button), ...examples.map(list => el('div', 'example', ...list.map(quote)))) : '');
}
const clock = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
