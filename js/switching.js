// Language switching: how often each person changes language, and what happens then.
import { confidence, spread } from './evidence.js';
import { LAUGHTER, emojiIn } from './text.js';

const CONVERSATION_GAP = 6 * 3600 * 1000; // the same as in stats.js
const MIN_WORDS = 2; // the language of a single word is too often wrong
const LAUGHING = new Set(['😂', '🤣', '😹', '😆']);

/** The language of a message, or null when it is mixed, unknown or too short to be sure. */
export function clearLanguage({ label, words }) {
  if (['none', 'unknown', 'mixed'].includes(label)) return null;
  return words.filter(w => w.language === label).length >= MIN_WORDS ? label : null;
}

/** languages[i] is the clear language of messages[i], or null. affection[i] and friction[i]: true or false. */
export function switchingTrends(messages, languages, affection, friction) {
  const both = () => ({ me: 0, them: 0 });
  const pairs = both(), switched = both(), followed = both(), couldFollow = both();
  const together = { funny: { n: both(), usual: both(), pairs: [] }, affection: { n: both(), usual: both(), pairs: [] }, friction: { n: both(), usual: both(), pairs: [] } };
  const switches = [], follows = [];
  let last = { me: null, them: null }; // the last clear message of each person in this conversation
  let previousMs = null;

  messages.forEach((m, i) => {
    if (previousMs !== null && m.ms - previousMs > CONVERSATION_GAP) last = { me: null, them: null };
    previousMs = m.ms;
    const language = languages[i];
    if (!language) return;
    const own = last[m.who], other = last[m.who === 'me' ? 'them' : 'me'];
    last[m.who] = { m, language };
    if (!own) return;
    pairs[m.who]++;
    const comesWith = [isFunny(m.text) && together.funny, affection[i] && together.affection, friction[i] && together.friction].filter(Boolean);
    if (own.language === language) {
      for (const t of comesWith) t.usual[m.who]++;
      return;
    }
    switched[m.who]++;
    switches.push([own.m, m]);
    for (const t of comesWith) { t.n[m.who]++; t.pairs.push([own.m, m]); }
    // Following: the other person wrote in the new language since this person's last message.
    if (!other || other.m.ms < own.m.ms) return;
    couldFollow[m.who]++;
    if (other.language === language) { followed[m.who]++; follows.push([own.m, other.m, m]); }
  });

  const rate = (n, of, examples) => ({ n, of, sample: of.me + of.them, confidence: confidence(Math.min(of.me, of.them)), examples: perPerson(examples) });
  const compared = t => ({ ...rate(t.n, switched, t.pairs), usual: { n: t.usual, of: same } });
  const same = { me: pairs.me - switched.me, them: pairs.them - switched.them };
  return {
    languages: new Set(languages.filter(Boolean)).size,
    switched: rate(switched, pairs, switches),
    followed: rate(followed, couldFollow, follows),
    funny: compared(together.funny),
    affection: compared(together.affection),
    friction: compared(together.friction),
  };
}

const perPerson = list => ['me', 'them'].flatMap(who => spread(list.filter(pair => pair.at(-1).who === who), 3)).sort((a, b) => a[0].ms - b[0].ms);
const isFunny = text => emojiIn(text).some(e => LAUGHING.has(e)) || text.toLowerCase().split(/[^\p{L}]+/u).some(w => LAUGHTER.test(w));
