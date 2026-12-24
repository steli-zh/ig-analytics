// Balance: who starts and ends conversations, who writes how much, double-texting, questions and replies.
import { confidence, spread } from './evidence.js';
import { wordsIn } from './text.js';

const HOUR = 3600 * 1000;
const CONVERSATION_GAP = 6 * HOUR; // the same as in stats.js
const DOUBLE_TEXT = [HOUR, 24 * HOUR]; // shorter is one thought in several messages, longer is a new start
const REPLY = 24 * HOUR;
const MANY = [30, 100, 300]; // sample sizes for messages and words

/** questions[i] says if messages[i] asks something. Examples are lists of messages that belong together. */
export function balanceTrends(messages, questions) {
  const both = () => ({ me: [], them: [] });
  const starts = both(), ends = both(), doubles = both(), asked = both(), noReply = both();
  const sent = { me: 0, them: 0 }, words = { me: 0, them: 0 }, replied = { me: 0, them: 0 };
  let previous = null;
  let waiting = []; // questions the other person has not written after yet

  messages.forEach((m, i) => {
    sent[m.who]++;
    words[m.who] += wordsIn(m.text).length;
    const silence = previous ? m.ms - previous.ms : Infinity;
    if (silence > CONVERSATION_GAP) {
      starts[m.who].push([m]);
      if (previous) ends[previous.who].push([previous]);
    }
    if (previous?.who === m.who && silence >= DOUBLE_TEXT[0] && silence <= DOUBLE_TEXT[1]) doubles[m.who].push([previous, m]);
    if (previous && previous.who !== m.who) {
      for (const q of waiting) m.ms - q.ms <= REPLY ? replied[q.who]++ : noReply[q.who].push([q]);
      waiting = [];
    }
    if (questions[i]) { asked[m.who].push([m]); waiting.push(m); }
    previous = m;
  });
  // The chat stops here. A question from its last 24 hours may still get a reply, so it is left out.
  for (const q of waiting) if (previous.ms - q.ms > REPLY) noReply[q.who].push([q]);

  const total = n => n.me + n.them;
  const size = lists => ({ me: lists.me.length, them: lists.them.length });
  const examples = lists => [...spread(lists.me, 3), ...spread(lists.them, 3)].sort((a, b) => a[0].ms - b[0].ms);
  // Shares: how much of all of them came from each person.
  const share = (n, unit, lists, steps) => ({ n, of: { me: total(n), them: total(n) }, sample: total(n), unit,
    confidence: confidence(total(n), steps), examples: lists ? examples(lists) : [] });
  const known = { me: replied.me + noReply.me.length, them: replied.them + noReply.them.length };
  const fewest = Math.min(known.me, known.them);
  return {
    count: messages.length, from: messages[0]?.ms, to: previous?.ms,
    messages: share(sent, 'messages', null, MANY),
    words: share(words, 'words', null, MANY),
    starts: share(size(starts), 'conversations', starts),
    ends: share(size(ends), 'finished conversations', ends),
    doubles: share(size(doubles), 'times', doubles),
    asked: share(size(asked), 'questions', asked),
    // Not a share: of the questions that each person asked, how many got a reply.
    replied: { n: replied, of: known, sample: total(known), unit: 'questions', confidence: confidence(fewest), examples: examples(noReply) },
  };
}
