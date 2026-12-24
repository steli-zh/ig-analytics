// Runs the page: Home (or Export guide) > Reading > What do you want to do?
// Then: Which one is you? > Pick a chat > Game > Score, or: Followers.
import { showFollowers, startFollowersPage } from './followers-page.js';
import { hourLabel, makeQuestions, points } from './game.js';
import { ExportError, readExport } from './read-export.js';
import { showStats } from './stats-page.js';
import { showTrends } from './trends-page.js';
import { chatStats, guessMe, playableChats, possibleMe } from './stats.js';

const $ = id => document.getElementById(id);
const SCREENS = ['home', 'guide', 'reading', 'choice', 'followers', 'me', 'chats', 'game', 'score', 'trends'];
let data = null;  // the export, only in this tab's memory: closing the tab forgets it
let me = '';      // the player's name in the chats
let chats = [];   // chats the player can pick
let game = null;  // { chat, stats, questions, results, onScreen } of the current game

/* ---------- screens ---------- */
function show(screen) {
  for (const id of SCREENS) $(id).hidden = id !== screen;
  document.body.dataset.screen = screen;
  matchBrowserColour();
  window.scrollTo(0, 0);
}
// The phone's browser bar gets the same colour as the page.
function matchBrowserColour() {
  const colour = getComputedStyle(document.body).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]').content = colour;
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

/* ---------- export guide ---------- */
// what is "chats" (chats and followers) or "followers" (only followers)
function showGuide(what) {
  for (const name of ['chats', 'followers']) {
    $(`guide-${name}`).setAttribute('aria-pressed', name === what);
    for (const el of document.querySelectorAll(`#guide .for-${name}`)) el.hidden = name !== what;
  }
}
$('guide-chats').addEventListener('click', () => showGuide('chats'));
$('guide-followers').addEventListener('click', () => showGuide('followers'));
$('to-guide').addEventListener('click', () => { showGuide('chats'); goTo('guide'); });
$('follow-guide').addEventListener('click', () => { showGuide('followers'); goTo('guide'); });
$('guide-back').addEventListener('click', () => history.back());

/* ---------- upload ---------- */
for (const id of ['choose', 'guide-choose']) $(id).addEventListener('click', () => $('file').click());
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
    startGame(chat, chatStats(chat, me));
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
function startGame(chat, stats) {
  game = { chat, stats, questions: makeQuestions({ stats, them: chat.them }), results: [] };
  showQuestion();
}
const current = () => game.questions[game.results.length];

const COLOURS = 6; // see css/game.css
const TYPING = 900; // how long the "typing…" dots show, in ms
let reveal = 0; // timer of the reveal that is waiting

function showQuestion() {
  clearTimeout(reveal);
  game.onScreen = game.results.length;
  const q = current();
  document.body.dataset.colour = game.results.length % COLOURS;
  matchBrowserColour();
  $('game').classList.remove('enter');
  void $('game').offsetWidth; // lets the same animation start again
  $('game').classList.add('enter');
  drawProgress();
  $('count').textContent = `Question ${game.results.length + 1} of ${game.questions.length}`;
  $('question').textContent = q.text;
  $('question').classList.toggle('long', q.text.length > 34);
  $('burst').replaceChildren();
  $('mark').hidden = true;
  $('answer').replaceChildren();
  $('next').hidden = true;
  $('skip').hidden = false;

  $('options').className = `list ${q.options?.[0].value === 'me' ? 'bubbles' : 'emojis'}`;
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
    $('lock').hidden = false;
    drawValue();
  }
}

function drawProgress() {
  $('points').textContent = `${total()} points`;
  $('steps').replaceChildren(...game.questions.map((_, i) => {
    const step = document.createElement('i');
    step.classList.toggle('now', i === game.onScreen);
    step.style.setProperty('--won', `${game.results[i]?.won ?? 0}%`);
    return step;
  }));
}

function guessLabel(q, guess) {
  if (q.type === 'choice') return q.options.find(o => o.value === guess).label;
  return q.hour ? hourLabel(guess) : `${guess.toLocaleString('en-US')} ${q.unit}`;
}
function drawValue() {
  const q = current(), guess = $('range').valueAsNumber;
  const big = document.createElement('b');
  big.textContent = q.hour ? hourLabel(guess) : guess.toLocaleString('en-US');
  $('value').replaceChildren(big, q.hour ? 'is my guess' : q.unit);
  $('value').classList.toggle('hour', Boolean(q.hour));
  $('range').style.setProperty('--at', `${(100 * (guess - q.min)) / (q.max - q.min)}%`);
  $('range').setAttribute('aria-valuetext', guessLabel(q, guess));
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
  $('lock').hidden = true;
  $('game').classList.remove('enter');
  for (const el of $('options').children) {
    el.disabled = true;
    if (el.dataset.value === guess) el.classList.add('picked');
  }
  game.results.push({ q, guess, won });

  const typing = document.createElement('div');
  typing.className = 'reply typing';
  typing.append(...[1, 2, 3].map(() => document.createElement('i')));
  typing.setAttribute('aria-hidden', 'true');
  $('answer').replaceChildren(typing);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  reveal = setTimeout(() => showAnswer(q, guess, won), calm ? 0 : TYPING);
}

function showAnswer(q, guess, won) {
  for (const el of $('options').children) {
    el.classList.remove('picked');
    if (el.dataset.value === q.answer) el.classList.add('right');
    else if (el.dataset.value === guess) el.classList.add('wrong');
  }
  if (q.type === 'number') {
    $('mark').style.setProperty('--answer', (q.answer - q.min) / (q.max - q.min));
    $('mark').hidden = false;
  }
  const score = paragraph(`+${won} points`, 'points');
  const verdict = document.createElement('small');
  verdict.textContent = verdictFor(q, won);
  score.prepend(verdict);
  $('answer').replaceChildren(paragraph(q.reveal, 'reply'), score);
  if (won === 100) burst();

  drawProgress();
  $('next').textContent = current() ? 'Next question' : 'See my score';
  $('next').hidden = false;
  $('skip').hidden = !current(); // after the last question, the main button goes to the same place
  $('next').focus();
}

function verdictFor(q, won) {
  if (q.type === 'choice') return won ? 'Correct!' : 'Nope!';
  if (won === 100) return 'Bullseye!';
  if (won >= 80) return 'So close!';
  if (won >= 50) return 'Not bad!';
  return won ? 'Way off!' : 'Not even close!';
}

function burst() {
  $('burst').replaceChildren(...Array.from({ length: 16 }, (_, i) => {
    const bit = document.createElement('i');
    const angle = (i / 16) * 2 * Math.PI, far = 120 + 80 * Math.random();
    bit.style.setProperty('--x', `${Math.cos(angle) * far}px`);
    bit.style.setProperty('--y', `${Math.sin(angle) * far * 1.4}px`);
    bit.style.setProperty('--turn', `${Math.random() * 360 - 180}deg`);
    return bit;
  }));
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
  clearTimeout(reveal);
  showScore();
  history.replaceState({ screen: 'score' }, ''); // Back goes to the chat list, not to the last question
  show('score');
  $('total').focus();
}

/* ---------- score ---------- */
const total = () => game.results.reduce((sum, r) => sum + r.won, 0);

function showScore() {
  const answered = game.results.length; // 0 when the player skipped everything
  const big = document.createElement('b');
  big.textContent = total();
  $('total').replaceChildren(...(answered ? ['You got ', big, ` of ${answered * 100} points`] : ['Here are your stats']));
  $('answers').hidden = !answered;
  $('again').textContent = answered ? 'Play again' : 'Play the game';
  $('review').replaceChildren(...game.results.map(({ q, guess, won }) => {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = q.text;
    li.append(b, paragraph(`Your guess: ${guessLabel(q, guess)}. Answer: ${q.reveal} +${won}`));
    return li;
  }));
  showStats($('stats'), game.chat, me, game.stats);
}
$('again').addEventListener('click', () => {
  startGame(game.chat, game.stats);
  history.replaceState({ screen: 'game' }, '');
  show('game');
});
$('other').addEventListener('click', () => history.back());
$('to-trends').addEventListener('click', () => {
  showTrends(game.chat, me);
  goTo('trends');
});
$('trends-back').addEventListener('click', () => history.back());

function paragraph(text, className = '') {
  const p = document.createElement('p');
  p.textContent = text;
  p.className = className;
  return p;
}
