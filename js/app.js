// Runs the page: Home > Reading > What do you want to do?
// Then: Which one is you? > Pick a chat > Game > Score, or: Followers.
import { showFollowers, startFollowersPage } from './followers-page.js';
import { hourLabel, makeQuestions, points } from './game.js';
import { ExportError, readExport } from './read-export.js';
import { drawStats } from './stats-page.js';
import { chatStats, guessMe, playableChats, possibleMe } from './stats.js';

const $ = id => document.getElementById(id);
const SCREENS = ['home', 'reading', 'choice', 'followers', 'me', 'chats', 'game', 'score'];
let data = null;  // the export, only in this tab's memory: closing the tab forgets it
let me = '';      // the player's name in the chats
let chats = [];   // chats the player can pick
let game = null;  // { them, stats, questions, results } of the current game

/* ---------- screens ---------- */
function show(screen) {
  for (const id of SCREENS) $(id).hidden = id !== screen;
  window.scrollTo(0, 0);
}
// Like show(), but the phone's Back button returns to the screen before it.
function goTo(screen) {
  history.pushState({ screen }, '');
  show(screen);
}
window.addEventListener('popstate', event => show(data ? event.state?.screen || 'home' : 'home'));

function button(title, details, onClick) {
  const el = document.createElement('button');
  const b = document.createElement('b');
  b.textContent = title; // textContent, never innerHTML: names come from other people
  el.append(b, details);
  el.addEventListener('click', onClick);
  return el;
}

/* ---------- upload ---------- */
$('choose').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const files = [...$('file').files];
  $('file').value = ''; // so the same file can be chosen again
  if (!files.length) return;
  $('error').hidden = true;
  $('progress').value = 0;
  show('reading');
  try {
    data = await readExport(files, part => { $('progress').value = part; });
    $('to-game').hidden = !data.chats.length;
    $('no-game').hidden = Boolean(data.chats.length);
    goTo('choice');
  } catch (error) {
    console.error(error);
    data = null;
    $('error').textContent = error instanceof ExportError ? error.message
      : 'Something went wrong while reading the zip. Try again, or try on a laptop.';
    $('error').hidden = false;
    show('home');
  }
});

/* ---------- game or followers ---------- */
startFollowersPage();
$('to-game').addEventListener('click', () => {
  showNames();
  goTo('me');
});
$('to-followers').addEventListener('click', () => {
  showFollowers(data);
  goTo('followers');
});
$('followers-back').addEventListener('click', () => history.back());

/* ---------- which one is you? ---------- */
function showNames() {
  const guess = guessMe(data);
  const names = [...new Set([guess, ...possibleMe(data)])].filter(Boolean).slice(0, 10);
  $('names').replaceChildren(...names.map(name => button(name, name === guess ? 'Probably you' : '', () => {
    showChats(name);
    goTo('chats');
  })));
}

/* ---------- pick a chat ---------- */
function showChats(name) {
  me = name;
  chats = playableChats(data, me);
  const left = data.chats.length - chats.length;
  const notes = [];
  if (!chats.length) notes.push('No chats to play with. Go back and check which one is you.');
  if (left) notes.push(`${left} not shown (groups or very short chats).`);
  if (data.unreadable.length) notes.push(`${data.unreadable.length} damaged file(s) were skipped, so some numbers may be too low.`);
  $('chat-note').textContent = notes.join(' ');
  $('search').value = '';
  $('search').hidden = chats.length < 8;
  drawChats();
}

function drawChats() {
  const wanted = $('search').value.trim().toLowerCase();
  const found = chats.filter(c => c.them.toLowerCase().includes(wanted));
  $('chat-list').replaceChildren(...found.map(chat => button(chat.them, chatDetails(chat), () => {
    startGame(chat.them, chatStats(chat, me));
    goTo('game');
  })));
}
$('search').addEventListener('input', drawChats);

// Only a rough size: the exact numbers are part of the game.
function chatDetails({ messages }) {
  const n = messages.length;
  const step = n < 100 ? 10 : 10 ** (String(n).length - 1);
  const month = ms => new Date(ms).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  const [from, to] = [month(messages[0].ms), month(messages.at(-1).ms)];
  return `${(Math.floor(n / step) * step).toLocaleString('en-US')}+ messages · ${from === to ? from : `${from} – ${to}`}`;
}

/* ---------- game ---------- */
function startGame(them, stats) {
  game = { them, stats, questions: makeQuestions({ stats, them }), results: [] };
  showQuestion();
}
const current = () => game.questions[game.results.length];

function showQuestion() {
  const q = current();
  $('count').textContent = `Question ${game.results.length + 1} of ${game.questions.length} · ${total()} points`;
  $('question').textContent = q.text;
  $('answer').replaceChildren();
  $('next').hidden = true;
  $('skip').hidden = false;

  $('options').replaceChildren(...(q.options || []).map(({ value, label }) => {
    const el = button(label, '', () => answer(value));
    el.dataset.value = value;
    return el;
  }));

  $('slider').hidden = q.type !== 'number';
  if (q.type === 'number') {
    Object.assign($('range'), { min: q.min, max: q.max, step: q.step });
    $('range').value = Math.round((q.min + q.max) / 2);
    setSliderEnabled(true);
    drawValue();
  }
}

function guessLabel(q, guess) {
  if (q.type === 'choice') return q.options.find(o => o.value === guess).label;
  return q.hour ? hourLabel(guess) : `${guess.toLocaleString('en-US')} ${q.unit}`;
}
function drawValue() {
  const text = guessLabel(current(), $('range').valueAsNumber);
  $('value').textContent = text;
  $('range').setAttribute('aria-valuetext', text);
}
function setSliderEnabled(on) {
  for (const id of ['range', 'less', 'more', 'lock']) $(id).disabled = !on;
}
$('range').addEventListener('input', drawValue);
$('less').addEventListener('click', () => { $('range').stepDown(); drawValue(); });
$('more').addEventListener('click', () => { $('range').stepUp(); drawValue(); });
$('lock').addEventListener('click', () => answer($('range').valueAsNumber));

function answer(guess) {
  const q = current();
  const won = points(q, guess);
  setSliderEnabled(false);
  for (const el of $('options').children) {
    el.disabled = true;
    if (el.dataset.value === q.answer) el.classList.add('right');
    else if (el.dataset.value === guess) el.classList.add('wrong');
  }
  $('answer').replaceChildren(paragraph(`+${won} points`, 'points'), paragraph(q.reveal));
  game.results.push({ q, guess, won });
  $('next').textContent = current() ? 'Next question' : 'See my score';
  $('next').hidden = false;
  $('skip').hidden = !current(); // after the last question, the main button goes to the same place
  $('next').focus();
}

$('next').addEventListener('click', () => {
  if (current()) {
    showQuestion();
    window.scrollTo(0, 0);
    $('question').focus();
  } else finish();
});
$('skip').addEventListener('click', finish);

function finish() {
  showScore();
  history.replaceState({ screen: 'score' }, ''); // Back goes to the chat list, not to the last question
  show('score');
  $('total').focus();
}

/* ---------- score ---------- */
const total = () => game.results.reduce((sum, r) => sum + r.won, 0);

function showScore() {
  const answered = game.results.length; // 0 when the player skipped everything
  $('total').textContent = answered ? `You got ${total()} of ${answered * 100} points` : 'Here are your stats';
  $('answers').hidden = !answered;
  $('again').textContent = answered ? 'Play again' : 'Play the game';
  $('review').replaceChildren(...game.results.map(({ q, guess, won }) => {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = q.text;
    li.append(b, paragraph(`Your guess: ${guessLabel(q, guess)}. Answer: ${q.reveal} +${won}`));
    return li;
  }));
  drawStats($('stats'), game.stats, game.them);
}
$('again').addEventListener('click', () => {
  startGame(game.them, game.stats);
  history.replaceState({ screen: 'game' }, '');
  show('game');
});
$('other').addEventListener('click', () => history.back());

function paragraph(text, className = '') {
  const p = document.createElement('p');
  p.textContent = text;
  p.className = className;
  return p;
}
