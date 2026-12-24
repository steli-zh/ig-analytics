// The followers page: totals, three lists, search and sorting.
import { el, tile } from './dom.js';
import { followStats } from './stats.js';

const PAGE = 100; // long lists are shown in parts, so phones stay fast
const LISTS = {
  dontFollowMe: { title: "Don't follow me back", date: 'You followed them on' },
  iDontFollow: { title: "I don't follow back", date: 'They followed you on' },
  mutual: { title: 'Mutual', date: 'Mutual since' },
};
const number = n => n.toLocaleString('en-US');
const day = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Search and sort one list. sort is "name", "newest" or "oldest". Unknown dates always go last. */
export function findPeople(people, search, sort) {
  const wanted = search.trim().toLowerCase().replace(/^@/, '');
  const byName = (a, b) => a.name.localeCompare(b.name, 'en');
  const byDate = (a, b) => {
    if (!a.ms || !b.ms) return (a.ms ? 0 : 1) - (b.ms ? 0 : 1) || byName(a, b);
    return (sort === 'newest' ? b.ms - a.ms : a.ms - b.ms) || byName(a, b);
  };
  return people.filter(p => p.name.includes(wanted)).sort(sort === 'name' ? byName : byDate);
}

const $ = id => document.getElementById(id);
let stats = null;
let current = 'dontFollowMe';
let shown = PAGE;

export function showFollowers(data) {
  stats = followStats(data);
  $('follow-data').hidden = !stats;
  $('follow-help').hidden = Boolean(stats);
  if (!stats) {
    $('follow-missing').textContent = missing(data);
    return;
  }
  const damaged = data.unreadable.some(path => /follow/i.test(path));
  $('follow-damaged').hidden = !damaged;
  $('follow-totals').replaceChildren(
    tile('Followers', number(stats.followers)), tile('Following', number(stats.following)), tile('Mutual', number(stats.mutual.length)));
  $('people-search').value = '';
  $('people-sort').value = 'name';
  choose('dontFollowMe');
}

function missing({ followers, following }) {
  if (followers.size) return 'This export has your followers, but not the accounts you follow. Both are needed to compare them.';
  if (following.size) return 'This export has the accounts you follow, but not your followers. Both are needed to compare them.';
  return 'This export has no follower data.';
}

function choose(list) {
  current = list;
  $('people-lists').replaceChildren(...Object.entries(LISTS).map(([key, { title }]) => {
    const button = el('button', '', title, el('b', '', number(stats[key].length)));
    button.setAttribute('aria-pressed', key === current);
    button.addEventListener('click', () => {
      choose(key);
      $('people-lists').querySelector('[aria-pressed="true"]').focus();
    });
    return button;
  }));
  restart();
}

function restart() {
  shown = PAGE;
  draw();
}

function draw() {
  const people = findPeople(stats[current], $('people-search').value, $('people-sort').value);
  $('people').replaceChildren(...people.slice(0, shown).map(person));
  $('people-empty').textContent = people.length ? '' : stats[current].length ? 'No username matches your search.' : 'Nobody here.';
  $('people-more').hidden = people.length <= shown;
}

function person({ name, ms }) {
  const link = el('a', '', `@${name}`);
  link.href = `https://www.instagram.com/${encodeURIComponent(name)}/`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer'; // does not tell Instagram which website the click came from
  return el('li', '', link, el('span', 'small', ms ? `${LISTS[current].date} ${day(ms)}` : 'Date unknown'));
}

export function startFollowersPage() {
  $('people-search').addEventListener('input', restart);
  $('people-sort').addEventListener('change', restart);
  $('people-more').addEventListener('click', () => {
    const first = shown;
    shown += PAGE;
    draw();
    $('people').children[first].querySelector('a').focus({ preventScroll: true });
  });
}
