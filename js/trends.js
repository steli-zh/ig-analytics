// The deeper trends. Nothing here touches the page: it runs in a Web Worker, and tests can call it directly.
// Messages come in as [{ ms, who, text }], where who is "me" or "them".
import { SUPPORTED, chatWords, readMessage, wordReader } from './language.js';

const MIN_MESSAGES = 30; // messages with words, both people together
const EXAMPLES = 5;
const CHUNK = 2000; // messages between two progress reports

/** onProgress gets a number from 0 to 1. Pauses after each chunk, so the page can still react without a worker. */
export async function findTrends(messages, onProgress = () => {}) {
  const pause = async part => { onProgress(part); await new Promise(done => setTimeout(done)); };
  return { language: await languageTrends(messages, pause) };
}

/* ---------- 1. language ---------- */
async function languageTrends(messages, pause) {
  const readWord = wordReader(chatWords(messages.map(m => m.text)));
  const groups = new Map(); // group name -> { me, them, examples }
  const spellings = new Map(); // Bulgarian entry -> { cyrillic: Map, latin: Map }
  const total = { me: 0, them: 0 };
  let noWords = 0;

  for (const [i, { ms, who, text }] of messages.entries()) {
    if (i % CHUNK === 0) await pause(i / messages.length);
    const { label, alphabet, words } = readMessage(text, readWord);
    if (label === 'none') { noWords++; continue; }
    total[who]++;
    const name = label === 'Bulgarian' ? `Bulgarian, ${alphabet}` : label;
    if (!groups.has(name)) groups.set(name, { name, me: 0, them: 0, examples: [] });
    const group = groups.get(name);
    group[who]++;
    group.examples.push({ ms, who, text });
    for (const { word, entry, language, alphabet: letters } of words) {
      if (language !== 'Bulgarian' || !entry) continue;
      if (!spellings.has(entry)) spellings.set(entry, { cyrillic: new Map(), latin: new Map() });
      const seen = spellings.get(entry)[letters];
      seen.set(word, (seen.get(word) || 0) + 1);
    }
  }
  await pause(1);

  const count = total.me + total.them;
  const unknown = groups.get('unknown');
  const unsure = count ? ((unknown?.me || 0) + (unknown?.them || 0)) / count : 0;
  const size = g => g.me + g.them;
  return {
    enough: count >= MIN_MESSAGES, needed: MIN_MESSAGES, count, total, noWords, unsure,
    confidence: count >= 300 && unsure < 0.1 ? 'high' : count >= 100 && unsure < 0.25 ? 'medium' : 'low',
    groups: [...groups.values()].sort((a, b) => (a.name === 'unknown') - (b.name === 'unknown') || size(b) - size(a))
      .map(g => ({ ...g, examples: spread(g.examples) })),
    unsupported: [...groups.keys()].filter(name => !['mixed', 'unknown', ...SUPPORTED].includes(name) && !name.startsWith('Bulgarian')),
    bothSpellings: [...spellings].filter(([, s]) => s.cyrillic.size && s.latin.size)
      .map(([entry, s]) => ({ entry, cyrillic: byCount(s.cyrillic), latin: byCount(s.latin) }))
      .sort((a, b) => Math.min(sum(b.cyrillic), sum(b.latin)) - Math.min(sum(a.cyrillic), sum(a.latin))).slice(0, 5),
  };
}

const byCount = counts => [...counts].sort((a, b) => b[1] - a[1]);
const sum = list => list.reduce((total, [, n]) => total + n, 0);
// Examples from the whole chat, not only from its first days.
const spread = list => (list.length <= EXAMPLES ? list
  : Array.from({ length: EXAMPLES }, (_, i) => list[Math.round((i * (list.length - 1)) / (EXAMPLES - 1))]));
