// Checks the Timing section with invented chats. Called by tests.js. Times are local, like on the page.
import { chatStats } from '../js/stats.js';
import { sleepHours, timingTrends } from '../js/timing.js';

const MINUTE = 60000;

export function checkTiming(same) {
  const hours = active => Array.from({ length: 24 }, (_, h) => active(h));
  same('Sleep: quiet from 1 to 9', sleepHours(hours(h => (h >= 1 && h < 9 ? 0 : 10))), { from: 1, to: 9 });
  same('Sleep: a few night messages are fine', sleepHours(hours(h => (h < 8 ? 1 : 20))), { from: 0, to: 8 });
  same('Sleep: quiet work hours are not sleep', sleepHours(hours(h => (h >= 9 && h < 17 ? 0 : 10))), null);
  same('Sleep: too few messages', sleepHours(hours(h => (h < 8 ? 0 : 3))), null);

  // 20 equal days, waits counted by hand. me: 5, 20 and 88 minutes. them: 10, 345 (12:15 to 18:00) and 190 (18:20 to 21:30).
  const chat = [];
  const say = (day, hour, minute, who) => chat.push({ ms: new Date(2026, 0, 5 + day, hour, minute).getTime(), who, type: 'text', text: 'x' });
  for (let day = 0; day < 20; day++) {
    say(day, 12, 0, 'me'); say(day, 12, 10, 'them'); say(day, 12, 15, 'me');
    say(day, 18, 0, 'them'); say(day, 18, 20, 'me');
    say(day, 21, 30, 'them'); say(day, 21, 31, 'them'); say(day, 21, 32, 'them');
    say(day, 23, 0, 'me');
  }
  const quietNight = timingTrends(chat);
  same('Timing: usual reply time (seconds)', quietNight.all.usual, { me: 20 * 60, them: 190 * 60 });
  same('Timing: same reply times as the chat stats', quietNight.all.usual,
    chatStats({ messages: chat.map(m => ({ ...m, sender: m.who })) }, 'me').medianReplySeconds);
  same('Timing: by the hour when the message came', quietNight.all.parts.map(p => [p.me, p.them]),
    [[null, null], [null, null], [null, null], [null, null], [300, 10650], [null, null], [1200, 11400], [5280, null]]);
  same('Timing: a weekday with too few replies stays empty', quietNight.all.weekdays[0].them, null);
  same('Timing: examples are a message and its reply', quietNight.all.examples.every(([a, b]) => a.who !== b.who && b.ms > a.ms), true);

  // The same, but them also replies at 02:00 on 6 nights, and writes at 08:05 every morning.
  const late = [...chat];
  for (let day = 0; day < 20; day++) late.push({ ms: new Date(2026, 0, 5 + day, 8, 5).getTime(), who: 'them', type: 'text', text: 'x' });
  for (let day = 0; day < 6; day++) late.push({ ms: new Date(2026, 0, 6 + day, 2, 0).getTime(), who: 'them', type: 'text', text: 'x' });
  late.sort((a, b) => a.ms - b.ms);
  const { sleep, all, awake } = timingTrends(late);
  same('Timing: sleep hours for both', sleep, { me: { from: 0, to: 8 }, them: { from: 0, to: 8 } });
  same('Timing: replies in sleep hours are left out', [all.n.them, awake.n.them], [66, 60]);
  same('Timing: without sleep is never "high"', timingTrends(Array.from({ length: 2000 }, (_, i) =>
    ({ ms: new Date(2026, 0, 5 + Math.floor(i / 20), 12, (i % 20) * 2).getTime(), who: i % 2 ? 'me' : 'them' }))).awake.confidence, 'medium');

  const start = new Date(2026, 5, 1, 12).getTime(), DAY = 24 * 60 * MINUTE;
  let ms = start;
  const gaps = [1, 0.9, 5, 2, 30, 1.5, 3, 1].map((days, i) => ({ ms: ms += days * DAY, who: i % 3 ? 'them' : 'me', type: 'text', text: `${days}` }));
  const { silences } = timingTrends([{ ms: start, who: 'me', type: 'text', text: 'first' }, ...gaps]);
  same('Silences: who writes first, a day or more', [silences.n, silences.confidence], [{ me: 3, them: 4 }, null]);
  same('Silences: the longest, with the first message after it', silences.longest.map(s => s.pair[1].text), ['30', '5', '3', '2', '1.5']);
  same('Timing: a small chat has not enough data', timingTrends(chat.slice(0, 9)).all.confidence, null);
}
