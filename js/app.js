// Runs the page: Home > Reading > Which one is you? > Pick a chat.
import { ExportError, readExport } from './read-export.js';
import { guessMe, playableChats, possibleMe } from './stats.js';

const $ = id => document.getElementById(id);
const SCREENS = ['home', 'reading', 'me', 'chats', 'ready'];
let data = null;  // the export, only in this tab's memory: closing the tab forgets it
let chats = [];   // chats the player can pick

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
    showNames();
    goTo('me');
  } catch (error) {
    console.error(error);
    data = null;
    $('error').textContent = error instanceof ExportError ? error.message
      : 'Something went wrong while reading the zip. Try again, or try on a laptop.';
    $('error').hidden = false;
    show('home');
  }
});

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
function showChats(me) {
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
    $('ready-title').textContent = `You picked ${chat.them}`;
    goTo('ready');
  })));
}
$('search').addEventListener('input', drawChats);
$('other').addEventListener('click', () => history.back());

// Only a rough size: the exact numbers are part of the game.
function chatDetails({ messages }) {
  const n = messages.length;
  const step = n < 100 ? 10 : 10 ** (String(n).length - 1);
  const month = ms => new Date(ms).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  const [from, to] = [month(messages[0].ms), month(messages.at(-1).ms)];
  return `${(Math.floor(n / step) * step).toLocaleString('en-US')}+ messages · ${from === to ? from : `${from} – ${to}`}`;
}
