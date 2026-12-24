// Draws the full chat stats, shown under the score.
import { duration, hourLabel } from './game.js';
import { showEmoji } from './text.js';

const number = n => n.toLocaleString('en-US');
const messages = n => `${number(n)} ${n === 1 ? 'message' : 'messages'}`;
const date = iso => new Date(`${iso}T00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Make a page element. Text is always added as text, never as HTML: names and words come from the chat.
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

export function drawStats(box, stats, them) {
  const total = stats.messages.me + stats.messages.them;
  box.replaceChildren(
    el('h2', '', `Your chat with ${them}`),
    el('div', 'tiles',
      tile('Messages', number(total)),
      tile('Days you wrote', number(stats.activeDays)),
      tile('Longest streak', `${number(stats.longestStreakDays)} ${stats.longestStreakDays === 1 ? 'day' : 'days'}`),
      tile('Messages per day you wrote', (total / stats.activeDays).toFixed(1)),
      tile('First message', date(stats.firstDay)),
      tile('Busiest day', date(stats.busiestDay.day), messages(stats.busiestDay.messages))),
    ...compare(stats, them),
    ...overTime(stats.months),
    ...columns('Time of day', stats.hours.map((n, hour) => ({ name: hourLabel(hour), short: hour % 6 ? '' : `${hour}:00`, n }))),
    ...columns('Day of the week', stats.weekdays.map((n, i) => ({ name: WEEKDAYS[i], short: WEEKDAYS[i].slice(0, 3), n }))),
    ...topEmoji(stats),
    ...topWords(stats, them),
  );
}

const tile = (label, value, extra = '') => el('div', 'tile', el('span', '', label), el('b', '', value), el('span', '', extra));

/* ---------- you and them ---------- */
function compare({ messages: sent, wordTotal, emojiTotal, conversationStarts, medianReplySeconds, types }, them) {
  const ofType = (...names) => ({
    me: names.reduce((sum, t) => sum + (types.me[t] || 0), 0),
    them: names.reduce((sum, t) => sum + (types.them[t] || 0), 0),
  });
  const rows = [
    ['Messages', sent], ['Words', wordTotal], ['Emoji', emojiTotal], ['Conversations started', conversationStarts],
    ['Photos and videos', ofType('photo', 'video')], ['Voice messages', ofType('audio')],
    ['Reels, posts and links', ofType('share')], ['Stickers and GIFs', ofType('sticker', 'gif')],
  ].filter(([, n]) => n.me + n.them > 0);

  const list = rows.map(([label, n]) => {
    const bar = el('div', 'split');
    for (const who of ['me', 'them']) {
      if (!n[who]) continue;
      const part = el('i', who);
      part.style.flexGrow = n[who];
      bar.append(part);
    }
    return el('div', 'compare', el('p', '', label), values(number(n.me), number(n.them)), bar);
  });
  const reply = seconds => (seconds === null ? 'no replies' : duration(seconds));
  list.push(el('div', 'compare', el('p', '', 'Usual reply time'), values(reply(medianReplySeconds.me), reply(medianReplySeconds.them))));

  return [el('h2', '', 'Who does what'),
    el('p', 'legend', el('span', '', el('i', 'me'), 'You'), el('span', '', el('i', 'them'), them)), ...list];
}
const values = (me, theirs) => el('div', 'values', el('b', '', me), el('b', '', theirs));

/* ---------- column charts ---------- */
function overTime(months) {
  if (months.length < 2) return [];
  if (months.length <= 60) {
    const every = Math.ceil(months.length / 4);
    return columns('Messages per month', months.map(([key, n], i) => {
      const [year, month] = key.split('-');
      const name = `${MONTHS[month - 1]} ${year}`;
      return { name, short: i % every ? '' : `${MONTHS[month - 1]} ${year.slice(2)}`, n };
    }));
  }
  const years = new Map(); // too many months for a phone screen
  for (const [key, n] of months) years.set(key.slice(0, 4), (years.get(key.slice(0, 4)) || 0) + n);
  return columns('Messages per year', [...years].map(([year, n], i) => ({ name: year, short: years.size > 8 && i % 2 ? '' : year, n })));
}

// Touch, hover or use the arrow keys to read one column. Starts on the highest one.
function columns(title, data) {
  const most = Math.max(...data.map(d => d.n));
  const readout = el('p', 'readout');
  const chart = el('div', 'columns');
  chart.tabIndex = 0;
  chart.setAttribute('role', 'slider');
  chart.setAttribute('aria-label', title);
  chart.setAttribute('aria-valuemin', 0);
  chart.setAttribute('aria-valuemax', data.length - 1);

  const bars = data.map(({ n }) => {
    const bar = el('i');
    bar.style.height = n ? `max(2px, ${(100 * n) / most}%)` : '0';
    return bar;
  });
  chart.append(...bars.map(bar => el('div', 'slot', bar)));

  let chosen = -1;
  const choose = i => {
    if (i < 0 || i >= data.length || i === chosen) return;
    bars[chosen]?.classList.remove('chosen');
    chosen = i;
    bars[i].classList.add('chosen');
    const text = `${data[i].name}: ${messages(data[i].n)}`;
    readout.textContent = text;
    chart.setAttribute('aria-valuenow', i);
    chart.setAttribute('aria-valuetext', text);
  };
  const fromPointer = event => {
    const { left, width } = chart.getBoundingClientRect();
    choose(Math.min(data.length - 1, Math.max(0, Math.floor(((event.clientX - left) / width) * data.length))));
  };
  chart.addEventListener('pointermove', fromPointer);
  chart.addEventListener('pointerdown', fromPointer);
  chart.addEventListener('keydown', event => {
    const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    choose(chosen + move);
  });
  choose(data.findIndex(d => d.n === most));

  const table = el('table', '', ...data.map(d => el('tr', '', el('th', '', d.name), el('td', '', number(d.n)))));
  return [el('h2', '', title), readout, chart,
    el('div', data.every(d => d.short) ? 'axis centred' : 'axis', ...data.map(d => el('span', '', d.short))),
    el('details', '', el('summary', '', 'Show as a table'), table)];
}

/* ---------- emoji and words ---------- */
function topEmoji({ topEmoji: list }) {
  if (!list.length) return [];
  return [el('h2', '', 'Top emoji'),
    el('div', 'emoji', ...list.slice(0, 8).map(([e, n]) => el('div', '', el('span', '', showEmoji(e)), el('b', '', number(n)))))];
}

function topWords({ topWords: words }, them) {
  if (!words.me.length && !words.them.length) return [];
  const column = (name, list) => el('div', '', el('h3', '', name), list.length
    ? el('ol', '', ...list.slice(0, 10).map(([word, n]) => el('li', '', el('span', '', word), el('b', '', number(n)))))
    : el('p', 'small', 'Nothing stands out.'));
  return [el('h2', '', 'Favourite words'), el('p', 'small', 'Common words like "the" or "това" are left out.'),
    el('div', 'words', column('You', words.me), column(them, words.them))];
}
