// Draws the full chat stats, shown under the score, with a date slicer on top.
import { el, tile } from './dom.js';
import { duration, hourLabel } from './game.js';
import { chatStats } from './stats.js';
import { showEmoji } from './text.js';

const number = n => n.toLocaleString('en-US');
const messages = n => `${number(n)} ${n === 1 ? 'message' : 'messages'}`;
const date = iso => new Date(`${iso}T00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** stats are the numbers for all dates. The slicer counts the chat again for the chosen dates. */
export function showStats(box, chat, me, stats) {
  const body = el('div');
  const first = dayNumber(stats.firstDay), last = dayNumber(stats.lastDay);
  const slicer = first === last ? '' : dateSlicer(first, last, (from, to) => {
    const all = from === first && to === last;
    const part = all ? stats : chatStats(chat, me, { from: startOfDay(from), to: startOfDay(to + 1) });
    if (part) drawStats(body, part, chat.them);
    else body.replaceChildren(el('p', 'bubble', 'No messages in these dates.'));
    return part ? part.messages.me + part.messages.them : 0;
  });
  if (!slicer) drawStats(body, stats, chat.them);
  box.replaceChildren(el('h2', '', `Your chat with ${chat.them}`), slicer, body);
}

/* ---------- date slicer ---------- */
// Days are counted since 1970, so a slider can use them.
const DAY = 24 * 3600 * 1000;
const dayNumber = iso => Date.parse(`${iso}T00:00Z`) / DAY;
const isoDay = day => new Date(day * DAY).toISOString().slice(0, 10);
const startOfDay = day => { // in the time zone of this phone or laptop
  const d = new Date(day * DAY);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()).getTime();
};

// onChange(from, to) gets day numbers and returns how many messages are left.
function dateSlicer(first, last, onChange) {
  const input = (type, label, min, max) => {
    const node = el('input');
    Object.assign(node, { type, min, max });
    node.setAttribute('aria-label', label);
    return node;
  };
  const boxes = ['From', 'To'].map(label => input('date', label, isoDay(first), isoDay(last)));
  const handles = ['First day', 'Last day'].map(label => input('range', label, first, last));
  const slider = el('div', 'slider', ...handles);
  const result = el('p', 'small');
  result.setAttribute('role', 'status');
  const reset = el('button', 'link', 'Show all dates');
  let range = [first, last];

  const draw = () => {
    range.forEach((day, i) => {
      boxes[i].value = isoDay(day);
      handles[i].value = day;
      handles[i].setAttribute('aria-valuetext', date(isoDay(day)));
      slider.style.setProperty(i ? '--to' : '--from', (day - first) / (last - first));
    });
    handles[0].style.zIndex = range[0] > (first + last) / 2 ? 1 : 0; // or two handles at the end get stuck
    reset.hidden = range[0] === first && range[1] === last;
  };
  const apply = () => {
    draw();
    result.textContent = `${messages(onChange(...range))} in these dates`;
  };
  // A handle cannot pass the other one.
  const move = (i, day) => { range[i] = i ? Math.max(day, range[0]) : Math.min(day, range[1]); };

  handles.forEach((handle, i) => {
    handle.addEventListener('input', () => { move(i, handle.valueAsNumber); draw(); });
    handle.addEventListener('change', apply); // count only when the handle is released
  });
  boxes.forEach((dateBox, i) => {
    dateBox.addEventListener('change', () => { // also fires while a date is only half typed
      const day = dateBox.value ? dayNumber(dateBox.value) : NaN;
      if (!(day >= first && day <= last) || (i ? day < range[0] : day > range[1])) return;
      range[i] = day;
      apply();
    });
    dateBox.addEventListener('blur', draw); // a date that cannot be used goes back to the last good one
  });
  reset.addEventListener('click', () => {
    range = [first, last];
    apply();
    boxes[0].focus({ preventScroll: true });
  });
  apply();
  return el('div', 'card slicer', el('h3', '', 'Choose dates'),
    el('p', 'small', `All messages: ${date(isoDay(first))} – ${date(isoDay(last))}`),
    el('div', 'dates', el('label', '', 'From', boxes[0]), el('label', '', 'To', boxes[1])), slider, result, reset);
}

/* ---------- the stats ---------- */
function drawStats(box, stats, them) {
  const total = stats.messages.me + stats.messages.them;
  box.replaceChildren(
    el('div', 'tiles',
      tile('Messages', number(total)),
      tile('Days you wrote', number(stats.activeDays)),
      tile('Longest streak', `${number(stats.longestStreakDays)} ${stats.longestStreakDays === 1 ? 'day' : 'days'}`),
      tile('Messages per day you wrote', (total / stats.activeDays).toFixed(1)),
      tile('First message', date(stats.firstDay)),
      tile('Last message', date(stats.lastDay)),
      tile('Busiest day', date(stats.busiestDay.day), messages(stats.busiestDay.messages))),
    card(compare(stats, them)),
    card(overTime(stats.months)),
    card(columns('Time of day', stats.hours.map((n, hour) => ({ name: hourLabel(hour), short: hour % 6 ? '' : `${hour}:00`, n })))),
    card(columns('Day of the week', stats.weekdays.map((n, i) => ({ name: WEEKDAYS[i], short: WEEKDAYS[i].slice(0, 3), n })))),
    card(topEmoji(stats)),
    card(topWords(stats, them)),
  );
}
const card = parts => (parts.length ? el('div', 'card', ...parts) : '');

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
