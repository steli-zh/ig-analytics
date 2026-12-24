// Runs the same export through the old tool (IG Export Studio) and the new code, and lists every difference.
// The results show only numbers, never names or messages.
import { el } from '../js/dom.js';
import { messageType, readExport } from '../js/read-export.js';
import { chatStats, followStats, guessMe, playableChats, possibleMe } from '../js/stats.js';

const $ = id => document.getElementById(id);
const old = name => $('old').contentWindow.eval(name); // a function of the old tool
// The old tool counts these as messages. The new one does not.
const NOT_MESSAGES = ['unsent', 'call', 'reaction notice', 'notice', 'empty'];
const list = value => JSON.stringify(value);

// The old tool rounds every reply to whole seconds first, so its middle value can be 1 second off.
const sameValue = (key, a, b) => list(a) === list(b) || (key.endsWith('reply time') && a !== null && b !== null && Math.abs(a - b) <= 1);

let files = [];
$('file').addEventListener('change', async () => {
  files = [...$('file').files];
  if (!files.length) return;
  const data = await attempt(() => readExport(files));
  if (!data) return;
  const names = [...new Set([guessMe(data), ...possibleMe(data)])].filter(Boolean);
  $('me').replaceChildren(...names.map(name => el('option', '', name)));
  await attempt(() => compare(data));
});
$('me').addEventListener('change', () => attempt(async () => compare(await readExport(files))));

async function attempt(work) {
  $('summary').textContent = 'Comparing…';
  $('results').replaceChildren();
  try { return await work(); } catch (error) {
    console.error(error);
    $('summary').textContent = `Stopped: ${error.message}`;
  }
}

async function compare(data) {
  const me = $('me').value;
  const { entries } = await old('collectEntries')(files, () => {});
  const raw = await old('parseEntries')(entries, () => {});
  const asIs = oldStats(raw, me);
  const removed = {};
  for (const thread of raw.threads.values()) thread.messages = thread.messages.filter(m => {
    const type = messageType(m);
    if (!NOT_MESSAGES.includes(type)) return true;
    (removed[thread.id] ??= {})[type] = (removed[thread.id][type] || 0) + 1;
    return false;
  });
  const cleaned = oldStats(raw, me);

  const chats = playableChats(data, me).map((chat, i) => {
    const now = newStats(chatStats(chat, me));
    const differs = was => Object.keys(now).filter(key => !sameValue(key, now[key], was[key]));
    return { name: `Chat ${i + 1}`, now, was: asIs.chats.get(chat.id), clean: cleaned.chats.get(chat.id),
      removed: removed[chat.id] || {}, before: differs(asIs.chats.get(chat.id)), after: differs(cleaned.chats.get(chat.id)) };
  });
  const follow = compareFollowers(followStats(data), asIs.profiles);
  const unexplained = chats.filter(c => c.after.length).length + follow.filter(f => !f.same).length;

  $('summary').textContent = unexplained ? `❌ ${unexplained} with differences to check` : '✅ Everything matches or is explained';
  $('results').append(
    el('div', 'card', el('h2', '', 'Chats'),
      el('p', '', `${chats.length} chats compared, ${Object.keys(chats[0]?.now || {}).length} numbers in each.`),
      el('p', '', `Same in both tools right away: ${chats.filter(c => !c.before.length).length}`),
      el('p', '', `Same after removing calls, notices, unsent and empty messages: ${chats.filter(c => c.before.length && !c.after.length).length}`),
      el('p', '', `Still different: ${chats.filter(c => c.after.length).length}`)),
    el('div', 'card', el('h2', '', 'Followers'), ...follow.map(f => el('p', '', `${f.same ? '✅' : '❌'} ${f.text}`))),
    ...chats.filter(c => c.before.length).slice(0, 50).map(chatCard));
  window.comparison = { chats, follow };
}

function chatCard({ name, now, was, clean, removed, before, after }) {
  const short = value => (Array.isArray(value) ? 'list' : list(value));
  const reasons = Object.entries(removed).map(([type, n]) => `${type}: ${n}`).join(', ') || 'nothing';
  return el('div', 'card', el('h2', '', `${after.length ? '❌' : '✅'} ${name}`),
    el('p', '', `Not counted by the new website: ${reasons}`),
    el('table', '', el('tr', '', ...['', 'Old', 'Old, cleaned', 'New'].map(t => el('th', '', t))),
      ...before.concat(after.filter(k => !before.includes(k))).map(key => el('tr', '', el('th', '', key), ...[was, clean, now].map(s => el('td', '', short(s[key])))))));
}

/* ---------- the same numbers from both tools ---------- */
function newStats(s) {
  return {
    'Sent by me': s.messages.me, 'Sent by them': s.messages.them,
    'I started': s.conversationStarts.me, 'They started': s.conversationStarts.them,
    'My reply time': rounded(s.medianReplySeconds.me), 'Their reply time': rounded(s.medianReplySeconds.them),
    'Active days': s.activeDays, 'Longest streak': s.longestStreakDays,
    'First day': s.firstDay, 'Last day': s.lastDay, 'Most on one day': s.busiestDay.messages,
    Hours: s.hours, Weekdays: s.weekdays, Months: s.months.filter(([, n]) => n),
  };
}
const rounded = seconds => (seconds === null ? null : Math.round(seconds));

function oldStats(raw, me) {
  const model = old('buildModel')(raw, me, 6);
  const all = new Map(old('threadStats')(model).map(s => [s.key, s]));
  const messages = Map.groupBy(model.T.fact_message, m => m.thread_key);
  const chats = new Map();
  for (const thread of model.T.dim_thread) {
    const s = all.get(thread.thread_key);
    if (!s) continue;
    const rows = messages.get(thread.thread_key);
    const count = (size, index) => rows.reduce((sums, m) => { sums[index(m)]++; return sums; }, new Array(size).fill(0));
    const per = key => { const c = new Map(); for (const m of rows) c.set(key(m), (c.get(key(m)) || 0) + 1); return c; };
    const mine = rows.filter(m => m.is_from_me && m.is_conversation_start).length;
    chats.set(thread.thread_id, {
      'Sent by me': s.mine, 'Sent by them': s.messages - s.mine,
      'I started': mine, 'They started': s.starts - mine,
      'My reply time': rounded(s.my_reply), 'Their reply time': rounded(s.their_reply),
      'Active days': s.active_days, 'Longest streak': s.streak,
      'First day': s.first, 'Last day': s.last, 'Most on one day': Math.max(...per(m => m.date_key).values()),
      Hours: count(24, m => m.hour_key), Weekdays: count(7, m => m._wd - 1),
      Months: [...per(m => m.timestamp_local.slice(0, 7))].sort(),
    });
  }
  return { chats, profiles: model.T.dim_profile };
}

function compareFollowers(now, profiles) {
  if (!now) return [{ same: true, text: 'No follower lists to compare in this export' }];
  const day = ms => (ms ? new Date(ms).toLocaleDateString('sv-SE') : null); // like 2026-01-31
  const theirs = (keep, date) => profiles.filter(keep).map(p => [p.username.toLowerCase(), date(p)]);
  const pairs = {
    "Don't follow me back": [now.dontFollowMe, theirs(p => p.you_follow && !p.follows_you, p => p.you_follow_since)],
    "I don't follow back": [now.iDontFollow, theirs(p => p.follows_you && !p.you_follow, p => p.follows_you_since)],
    Mutual: [now.mutual, theirs(p => p.is_mutual, p => (p.follows_you_since && p.you_follow_since ? [p.follows_you_since, p.you_follow_since].sort()[1] : null))],
  };
  const sizes = [['Followers', now.followers, 'follows_you'], ['Following', now.following, 'you_follow']]
    .map(([name, n, key]) => { const was = profiles.filter(p => p[key]).length; return { same: n === was, text: `${name}: old ${was}, new ${n}` }; });
  return sizes.concat(Object.entries(pairs).map(([name, [mine, was]]) => {
    const same = list(mine.map(p => [p.name, day(p.ms)]).sort()) === list(was.sort());
    return { same, text: `${name}: old ${was.length}, new ${mine.length}, ${same ? 'same people and dates' : 'different people or dates'}` };
  }));
}
