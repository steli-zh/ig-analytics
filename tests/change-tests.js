// Checks "What stands out most" and "Change over time" with invented chats. Called by tests.js. Dates are local, like on the page.
import { compare } from '../js/changes.js';
import { findTrends } from '../js/trends.js';

let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const PLAIN = ['как си днес', 'добре съм', 'ок да', 'ще видим после', 'what are you doing', 'не знам още'];

/** A chat of some days in 2025. day(d) can change it: { n: messages, me: share, wait: minutes, text(who): string or nothing }. */
function chat(days, day = () => ({})) {
  const list = [];
  for (let d = 0; d < days; d++) {
    const { n = 8, me = 0.5, wait = 5, text = () => null, skip } = day(d);
    if (skip) continue;
    let ms = new Date(2025, 0, 1 + d, 12, Math.floor(random() * 60)).getTime();
    const size = Math.max(1, Math.round(n * (0.5 + random())));
    for (let k = 0; k < size; k++) {
      const who = random() < me ? 'me' : 'them';
      ms += (list.at(-1)?.who === who ? 0.5 : wait * (0.5 + random())) * 60000;
      list.push({ ms, who, type: 'text', text: text(who) || PLAIN[Math.floor(random() * PLAIN.length)] });
    }
  }
  return list;
}
const april = d => d >= 90 && d < 120;
const brief = f => [f.key, f.who, f.up];
const find = async (days, day) => (await findTrends(chat(days, day))).changes;

export async function checkChanges(same) {
  let noisy = 0;
  for (let k = 0; k < 12; k++) noisy += (await find(200, () => ({ n: random() < 0.2 ? 25 : 5, me: 0.3 + 0.4 * random() }))).findings.length;
  same('Findings: 12 steady chats, at most 1 false finding', noisy <= 1 ? 'ok' : noisy, 'ok');

  const cases = {
    'more messages': [{ n: 30 }, ['messages', null, true]],
    'fewer messages': [{ n: 1.2 }, ['messages', null, false]],
    'I write a bigger part': [{ me: 0.85 }, ['share', null, true]],
    'they write a bigger part': [{ me: 0.15 }, ['share', null, false]],
    'more warm messages from them': [{ text: who => who === 'them' && random() < 0.4 && 'обичам те' }, ['warm', 'them', true]],
    'more hard messages from me': [{ text: who => who === 'me' && random() < 0.3 && 'много си глупава' }, ['hard', 'me', true]],
    'a topic in one month': [{ text: () => random() < 0.25 && 'отиваме на морето' }, ['topic', null, true]],
  };
  for (const [title, [change, expected]] of Object.entries(cases)) {
    const { findings, unit } = await find(240, d => (april(d) ? change : {}));
    same(`Findings: ${title}`, [unit, findings[0] && brief(findings[0]), findings[0]?.period?.from], ['month', expected, new Date(2025, 3, 1).getTime()]);
  }
  const slow = (await find(240, d => (april(d) ? { wait: 60 } : {}))).findings.filter(f => f.key === 'reply');
  same('Findings: both reply slower', slow.map(f => [f.who, f.up, f.value > 5 * f.rest]).sort(), [['me', true, true], ['them', true, true]]);

  const evening = (await find(240, d => (d === 100 ? { n: 120, text: () => 'отиваме на морето' } : {}))).findings;
  same('Findings: one evening is not a changed month', evening.filter(f => f.period).map(brief), []);
  same('Findings: one very busy day', evening.map(f => f.key), ['day']);
  const silence = (await find(240, d => ({ skip: (d > 100 && d < 130) || d % 9 === 0 }))).findings.find(f => f.key === 'silence');
  same('Findings: one very long silence', silence && [Math.round(silence.value / 86400000), silence.examples[0].length], [30, 2]);

  const busy = await find(240, d => (april(d) ? { n: 30, me: 0.9, wait: 60, text: who => (random() < 0.3 ? 'обичам те' : random() < 0.3 ? 'имам изпит' : random() < 0.3 && 'искам пица') } : {}));
  same('Findings: 5 at most, 2 topics at most', [busy.findings.length, busy.findings.filter(f => f.key === 'topic').length <= 2], [5, true]);
  same('Findings: examples are from the period', busy.findings.every(f => f.examples.length && (!f.period || f.examples.every(e => e.at(-1).ms >= f.period.from && e.at(-1).ms < f.period.to))), true);

  const { over, periods } = await find(240, d => (d < 120 ? {} : { n: 24, wait: 40, text: who => who === 'me' && random() < 0.3 && 'обичам те' }));
  same('Change: second half against the first', [over.messages.me.trend, over.reply.them.trend, over.warm.me.trend, over.warm.them.trend, over.starts.me.trend],
    ['more', 'more', 'more', null, 'same']);
  same('Change: one number for each period', [periods.length, over.messages.me.values.length, over.messages.me.values.every(v => v > 0)], [8, 8, true]);
  same('Change: days, not messages, decide', Math.abs(compare({ n: [50, 0, 0, 0, 0, 0], of: [50, 50, 50, 50, 50, 50] }, b => b < 3).z) < 2.8, true);
  same('Change: not enough messages', (await find(10)).enough, false);
  same('Change: one busy day is not enough', (await find(1, () => ({ n: 400 }))).enough, false);
}
