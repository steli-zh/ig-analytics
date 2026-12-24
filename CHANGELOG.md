# Changelog

## Automatic notices

**What changed**
- The website now finds Instagram's automatic notices by itself, in Bulgarian and
  English: likes, reactions, calls, attachments, deleted messages, new chat theme.
- Removed the page `tests/check-notices.html`. Nobody has to check by hand.
- 3 new checks.

**Why**
- A notice is not something a person wrote, so it must not count as a message.

**How it counts**
- Most notices start with the sender's full name, like "Мария Тестова изпрати
  прикачен файл". People do not write that, so the name and a typical word are
  enough. Notices without a name need an exact wording.
- An attachment still counts as something shared, but its text does not count.

**Known limits**
- The Bulgarian wordings were tested only with invented notices. A notice without
  a name and with another wording is still counted as a text.

**How to test**
- Tests page: "All 235 tests passed".

## Step 18: Change over time, and the 5 most unusual findings

**What changed**
- New first section on the "Deeper trends" screen, "What stands out most": up to
  5 findings, each with the period, the numbers, the usual numbers in this chat,
  the sample size, the confidence and example messages.
- New second section, "Change over time": messages a day, reply time, who starts,
  warm and hard messages. Second half against first half, and bars per period.
- `tools/make_fake_trends.py` makes a second fake chat, where March is different.
- 19 new checks.

**Why**
- To see first what is special in this chat, without reading every section.

**How it counts**
- Each week, month, 3 months, half-year or year is compared with the rest of the
  same chat. Never with other people or chats.
- It looks at: number of messages, who writes and starts more, reply times, warm
  and hard messages, topics, one very busy day, one very long silence.
- A finding must be 1.5 times more or less (or 15 points for shares), and very
  unlikely by chance. Days or weeks are compared, not single messages, so one
  long evening about one thing is not a changed month.
- The same thing in several periods is one finding, and at most 2 are topics.
- When fewer than 5 things are clear, it shows fewer and says so.

**Known limits**
- In 48 random invented chats where nothing changes, there were 3 wrong findings.
- Small changes are missed on purpose, and short chats often have no findings.
- A change in the middle of a period is harder to see: periods follow the calendar.
- Warm, hard and topics have the limits of their word lists.
- "Not relevant" under Friction does not change these two sections.
- It cannot know the reason, like a holiday, exams or living together.

**How to test**
- Tests page: "All 232 tests passed".
- Website: run `python tools/make_fake_trends.py`, then open
  `fake-data/fake-export-changes.zip`, "Deeper trends". The answers are at the
  top of the Python file.

## Step 17: Topics

**What changed**
- New "Topics" section on the "Deeper trends" screen, before "Warmth": the
  biggest topics and who writes about them, with example messages.
- By period: the 3 biggest topics and the words that stand out. Periods are
  weeks, months, 3 months, half-years or years, depending on the chat's length.
- "Appeared" and "Faded": topics and words that are much more common in one half
  of the messages, with the first or last date.
- 18 topics in Bulgarian and English in `js/words/`, easy to edit.
- Fixed: "вечер" and "вечеря", "сладка" and "сладкиш" are now different words.
- `tools/make_fake_trends.py` now also has exams, then the sea.
- 16 new checks.

**Why**
- To see what the chat is about, and how that changed.

**How it counts**
- A message has a topic when it has a word from that topic's list. One message
  can have several topics. Guesses about typos do not count.
- A period needs 30 messages with words, else "not enough data".
- Appeared or faded: 10 or more messages in one half, on 3 or more days, 3 times
  more often than in the other half, and unlikely by chance.
- Words that are in no list can also stand out, for example names of places.

**Known limits**
- On new invented messages: 33 of 35 were found, and 0 of 60 everyday ones got a
  wrong topic. Real chats have more slang, so expect more misses.
- A word can have another meaning: "не работи" counts as Work.
- Stickers, photos and voice messages have no words, so no topic.
- "Appeared" can be a season, like the sea in summer.
- Only Bulgarian and English.

**How to test**
- Tests page: "All 213 tests passed".
- Website: run `python tools/make_fake_trends.py`, then open
  `fake-data/fake-export-trends.zip`, "Deeper trends", "Topics".

## Step 16: Friction

**What changed**
- New "Friction" section on the "Deeper trends" screen: harsh words, blame,
  "always" and "never", pressure, talk about not caring, questions about where
  and with whom, and questions asked again without a reply.
- Each kind has a possible innocent explanation. Each message has a "Not
  relevant" button: the numbers are counted again without it, and it can be
  brought back. This is forgotten when the page closes.
- "Tense moments": several hard messages close together, how long until the chat
  was back to normal, and who wrote the first kind message.
- "Language switching" now also shows switches with friction.
- `tools/make_fake_trends.py` makes a fake chat to try all this.
- 15 new checks.

**Why**
- To look at difficult moments carefully: describe messages, never judge people.

**How it counts**
- Only when it is said to the other person: "много си глупава" counts, "тъп
  филм", "аз съм глупава" and "той каза, че си..." do not.
- Left out: negation ("не си глупава"), kind sentences ("you always make me
  laugh"), and jokes: with laughter, hearts or a nickname, or answered with a
  laugh. The page shows how many were left out.
- Fewer than 5: "not enough data for a pattern", and no messages are shown.
- A tense moment is 3 or more hard messages, each within 2 hours of the one
  before. Back to normal is 10 messages in a row without one, from both people.

**Known limits**
- It cannot see tone, or what happened outside the chat.
- On invented messages: 21 of 25 hard ones were found, but 9 of 24 tricky
  harmless ones were wrong too. After fixes, on new ones: 10 of 12 found, 5 of
  24 wrong, all "blame" or "always". 2 of those were then fixed.
- "заради теб започнах да спортувам" still looks like blame.
- "Not relevant" does not change the "Language switching" numbers.
- Only Bulgarian and English.

**How to test**
- Tests page: "All 197 tests passed".
- Website: `fake-data/fake-export-trends.zip`, Мария Тестова, "Skip to the
  stats", "Deeper trends", "Friction". Harsh words: 0 and 6.

## Step 15: Warmth

**What changed**
- New "Warmth" section on the "Deeper trends" screen: hearts and kisses,
  affection, nicknames, thanks, compliments, support, plans and apologies.
- For each: how many of each person's messages have it, example messages,
  confidence, and if it changed in the second half of the chat.
- "Language switching" now also shows if a switch comes with affection.
- The phrases are in `js/words/`, so new ones can be added there.
- 16 new checks.

**Why**
- To show the positive patterns before the difficult ones (step 16).

**How it counts**
- Exact phrases, in Cyrillic or Latin letters: "обичам те" counts, "обича те"
  does not.
- Negation is skipped ("не те обичам", "няма да се видим"), but "Не, обичам те"
  and "не знаеш колко те обичам" count.
- Words with several meanings count only in the right place: "мило, къде си"
  but not "рокля е скъпа", "много си сладка" but not "купих си хубава рокля".
- Messages with a hint of sarcasm (🙄, 🙃, "yeah right", "/s") are left out and
  shown separately.
- "More often" or "less often" only when chance is unlikely. The confidence is
  never "high", because these are word lists.

**Known limits**
- On 82 new invented messages, 39 of 48 warm ones were right, and 1 of 34 others
  was wrong. 3 of the misses were then fixed. Real chats have more variety.
- Praise for things ("Страхотна снимка!"), own nicknames and plans without a
  known phrase ("кафе утре в 5?") are missed.
- Sarcasm without a hint counts as warm. "не ти благодаря" counts as thanks.
- Only Bulgarian and English.

**How to test**
- Tests page: "All 182 tests passed".
- Website: `fake-data/fake-export-full.zip`, Мария Тестова, "Skip to the stats",
  "Deeper trends", "Warmth". Hearts and kisses: 24/89 and 16/100.

## Step 14: Language switching and style

**What changed**
- New "Language switching" section: how often each person switches, if they
  follow the other person's language, and if a switch comes with laughter.
- New "Style" section: signature words and emoji of each person, phrases both
  use and who used them first, and if the two styles grow more alike.
- Everything has example messages, except the growing alike chart.
- 16 new checks.

**Why**
- To show how two people write, not only how much.

**How it counts**
- A switch: a message in another language than the person's own message before
  it, in the same conversation. Another spelling (Cyrillic or Latin) is not a
  switch. Messages with fewer than 2 clear words are left out.
- Signature: used in 5 or more messages, on 3 or more days, at least 3 times
  more often than the other person, and too often to be chance.
- Shared phrase: 2 to 4 words, used in 3 or more messages by each person.
- Growing alike: the chat in 8 equal parts. For each part, how many of 100
  typical words and emoji are the same for both. It says "more" or "less" only
  when the change is steady. In 160 random chats without a real change, it was
  wrong once. A small real change can be missed (19 of 60).

**Known limits**
- Switches with arguments and affection wait for steps 15 and 16.
- Signature words can be topics or names, such as "library".
- Phrases ignore punctuation, so words from two sentences can be joined.
- "First" means first in this export.
- Growing alike needs about 200 typical words from each person in each part.
- A big chat with very many different words takes longer: 8 seconds for 120,000
  messages on a laptop. The page does not freeze.

**How to test**
- Tests page: "All 166 tests passed".
- Website: `fake-data/fake-export-full.zip`, Мария Тестова, "Skip to the stats",
  "Deeper trends". Switches language: 12/48 and 16/56.

## Step 13: Timing

**What changed**
- New "Timing" section on the "Deeper trends" screen: usual reply time for each
  person, by time of day and by weekday, with example replies.
- A switch shows the reply times for all hours, or without likely sleep hours.
- Who writes first after a silence of a day or more, and the 5 longest silences
  with the messages before and after.
- 15 new checks.

**Why**
- A message at midnight answered at 5 in the morning says more about sleep than
  about the chat, so both versions can be compared.

**How it counts**
- Reply time is the median, as in the stats: half of the replies are faster.
  After more than 6 hours it is a new conversation, not a reply.
- Likely sleep: the 8 hours when a person writes least, starting between 21:00
  and 04:00. It needs 50 messages, and at most 10% of them in those hours.
- "Without sleep" leaves out every reply where the wait touched those hours. Its
  confidence is never "high", because the hours are a guess.
- Fewer than 10 replies or silences: "not enough data".

**Known limits**
- One sleep time per person for the whole chat. Shift work, holidays and
  weekends are not noticed.
- Hours are in the time zone of this device. For somebody in another time zone,
  their sleep hours look moved, or are not found.
- Double-texting in "Balance" still counts nights.
- Calls and reactions do not end a silence.

**How to test**
- Tests page: "All 150 tests passed".
- Website: `fake-data/fake-export-full.zip`, Мария Тестова, "Skip to the stats",
  "Deeper trends", "Timing". Usual reply time: 2 min and 8 min.

## Step 12: Balance

**What changed**
- New "Balance" section on the "Deeper trends" screen: messages, words, who
  starts, who writes last, double-texting, questions asked, and questions that
  got a reply. Always for both people, with sample size and confidence. All but
  messages and words also have example messages.
- Questions are found with "?", or by how they start ("kak si", "where are
  you"), because many people leave out the "?". The lists are in `js/words/`.
- 11 new checks.

**Why**
- To show how the two people share the conversation, not only totals.

**How it counts**
- A conversation starts after more than 6 hours of silence, as in the stats.
- Double-texting: the same person writes again 1 to 24 hours later, without a
  reply in between. Several quick messages are not double-texting.
- A question got a reply when the other person wrote anything within 24 hours.
  Questions from the last 24 hours of the chat are left out.
- Less than 10 cases: "not enough data".

**Known limits**
- The website cannot know if a reply really answers the question.
- Calls, reactions and deleted messages do not count as replies.
- "Good night" and then "good morning" from the same person counts as
  double-texting. Sleep hours come in step 13.
- Questions without "?" are often missed. On 14 new examples, mostly without
  "?", 9 were found at first. 3 of the 5 missed ones were then added.
- A few statements look like questions, such as "видя ли го, ще му кажа".

**How to test**
- Tests page: "All 135 tests passed".
- Website: `fake-data/fake-export-full.zip`, Мария Тестова, "Skip to the stats",
  "Deeper trends", "Balance". Conversations started: 25 and 18.

## Step 11: Deeper trends, language

**What changed**
- New "Deeper trends" button on the stats page. The first section shows which
  languages each person writes in, with examples.
- Bulgarian is found in Cyrillic and in Latin letters. "няма", "nqma" and "nyama"
  count as one word. English words and real numbers are not converted.
- Handles word endings, stretched words, common typos and mixed messages. Words
  and messages can be "not sure".
- The word lists moved from `js/text.js` to one file per language in `js/words/`,
  with more words. "Favourite words" and the game work as before.
- 26 new checks.

**Why**
- The next trends need to know the language of each word.
- The work runs in a Web Worker, so the page does not freeze: 120,000 messages
  take about 2 seconds on a laptop.
- A normal worker would not be covered by the page's rule against sending data.
  This one is started in a way that is, and sending from it was tested: blocked.

**Known limits**
- On 49 invented messages it was not tuned on, 45 were right at first, with no
  mistakes in Bulgarian and English. Real chats have more slang, so expect more.
- One short Bulgarian word inside an English message is not noticed ("abe this
  is so funny").
- Some Latin spellings are unclear: "ste" can be "ще" or "сте".
- Close languages can be confused, such as short Russian messages with Bulgarian.
- The date slicer does not change the deeper trends yet.

**How to test**
- Tests page: "All 124 tests passed".
- Website: `fake-data/fake-export-full.zip`, Мария Тестова, "Skip to the stats",
  "Deeper trends". You should see 61 and 66 messages in Cyrillic.

## Step 10: Date slicer

**What changed**
- The stats page shows the first and last message date of the chat.
- "Choose dates" has two date boxes and a slider with two handles. All stats
  below follow the chosen dates. "Show all dates" goes back.
- 5 new checks.

**Why**
- The stats update when you let go of the slider, not while you drag, so big
  chats stay fast (120,000 messages: about half a second on a laptop).
- A reply just after the first chosen day still counts as a reply, because the
  message before it is remembered.
- The game and your score still use all dates.

**How to test**
- Tests page: "All 98 tests passed".
- Website: choose `fake-data/fake-export-full.zip`, play or skip the game with
  Мария Тестова, and set From to 1 February 2026. You should see 68 messages.

## Step 9: Final test

**What changed**
- New page `tests/compare-old-tool.html`. It runs the same export through the old
  tool and the new website and compares 14 numbers for each chat, and the
  follower lists. The website itself did not change.

**Results with fake data**
- The fake export, and a random one with 30 chats and 46,257 messages: every
  number matches or is explained. Follower lists have the same people and dates.

**Why the two tools differ**
- The old tool counts calls, "Liked a message" notices, unsent and empty messages
  as messages. The new website does not. This changes message counts, days, hours
  and reply times. Without them, both tools give the same numbers.
- The old tool rounds each reply to whole seconds, so its usual reply time can be
  1 second off.
- The old tool does not count flags as emoji, and treats a normal sentence with
  "unsent a message" in it as an unsent message, so it counts fewer words.
- The old tool removes English, Ukrainian and Russian common words. The new
  website removes English and Bulgarian ones, so favourite words differ.
- The old tool also shows groups and very short chats.

**Privacy results**
- A full run (upload, followers, game, stats) loaded only the website's own files.
  Nothing from the export was in any request, and nothing was stored.
- Ten ways to send data to another address were tried from the page. All ten were
  blocked. The same ten worked from a page without the privacy rule.
- The only way out is a click on a follower's name, which opens that profile on
  Instagram. The privacy rule cannot block links, so this was checked in the code.

**How to test**
- Tests page: "All 93 tests passed".
- Open `tests/compare-old-tool.html`, choose an export, and look for "Everything
  matches or is explained".

## Step 8: Export guide

**What changed**
- "How do I get the zip?" opens a guide with six steps, for phone and laptop.
- You choose "Chats and followers" or "Only followers", and the settings change to match.
- "Something went wrong?" helps with the most common problems.
- The followers page opens the same guide when follower data is missing.

**Why**
- One guide replaces two short lists, so there is only one place to update.
- The menu steps, the wait of up to 30 days and the 4 days to download come from
  Instagram's help page: https://help.instagram.com/181231772500920
  (checked 24 December 2026).
- That page says "Meta Account" is replacing "Accounts Center", so the guide names both.

**How to test**
- Tests page: "All 93 tests passed".
- Website: click "How do I get the zip?" and compare each step with Instagram.
- Ask a friend to follow the guide without help.

## Step 7: Design

**What changed**
- The whole website looks like a chat: speech bubbles, big text, and a bold
  colour for each screen and each question.
- Questions: "typing" dots show for about a second before the real answer.
  Number questions mark the right answer on the slider. The bars at the top fill
  up with your points, and 100 points gives a burst of bubbles.
- The score is very big, and the stats are on white cards.
- Error messages on the home screen are now above the upload button, so they are
  easy to see on small phones.
- The game rules and the numbers did not change.

**Why**
- The question screen was approved first, then used as the style for the rest.
- Charts are on white, so their colours stay easy to read.
- Animations turn off for people who chose less motion on their device.

**How to test**
- Tests page: "All 93 tests passed".
- Website: choose `fake-data/fake-export-full.zip` and go through every screen:
  followers, the game, the score and the stats.

## Step 6: Followers page

**What changed**
- After upload you choose: play the game, or see followers.
- The followers page has totals, three lists, search, sorting by name or follow
  date, and links to profiles.
- An export with only followers now works. It used to show an error.
- Without follower data, or with only one of the two lists, the page explains how
  to export both.
- 13 new checks and 2 new fake zips.

**Why**
- With only one list we cannot know who follows back, so no half answers are shown.
- "Mutual since" is the later of the two follow dates. If one date is missing, it
  says "Date unknown" instead of guessing.
- Lists show 100 people at a time, so phones stay fast.
- Profile links do not tell Instagram which website the click came from.

**How to test**
- Tests page: "All 93 tests passed".
- Website: choose `fake-data/fake-export-followers.zip`, then "See followers".
  You should see 9 followers, 12 following and 7 mutual.

## Step 5: Chat stats page

**What changed**
- After the last question, the page shows the score and then the full chat stats:
  totals, who does what, messages per month, time of day, day of the week, top
  emoji and favourite words.
- Your answers are still there, under "See my answers".
- "Skip to the stats" on every question goes straight to the stats. The score then
  counts only the questions you answered.
- Touch a chart, or use the arrow keys, to read each column. Every chart also has a table.
- 13 new checks, with more known answers in `expected.json`.

**Why**
- The stats page was planned for step 7. It moved up because the game should end
  with the real answers. Followers is now step 6, design 7, guide 8, final test 9.
- Chats longer than 5 years show years instead of months, so the chart fits a phone.

**How to test**
- Tests page: "All 80 tests passed".
- Website: play a game with `fake-data/fake-export-full.zip`, "Alex Demo", "Мария Тестова".
  The stats should show 193 messages, 42 days, and 14 Feb 2026 as the busiest day.

## Step 4: Game logic

**What changed**
- Picking a chat starts a game of 10 questions, with the answer and points after
  each guess, then a score and a list of all answers.
- "Play again" can choose other words.
- 14 new checks, including 300 random games.

**Why**
- Ties and missing data are never asked, because there is no fair answer. A spare
  question takes their place.
- The end of each slider is random, so its length does not give the answer away.
- All questions are about the picked chat. The planned follow question was removed:
  followers get their own page in step 6.
- The first answer shows only who sends more, not the numbers, because those are
  the next two questions.

**How to test**
- Tests page: "All 67 tests passed".
- Website: choose `fake-data/fake-export-full.zip`, "Alex Demo", "Мария Тестова".
  You sent 91 messages and she sent 102.

## Step 3: Upload and pick a chat

**What changed**
- The website now has a home page, upload, "Which one is you?" and "Pick a chat".
- Clear messages for: HTML exports, files that are not zips, unfinished downloads,
  and exports without chats.
- Exports split into several zips can be chosen together.
- A browser rule blocks the page from sending data anywhere.
- A helper page, `tests/check-notices.html`, finds notices counted as texts by mistake.
- 9 new checks and 3 new fake zips.

**Why**
- The chat list shows only rough sizes, such as "100+ messages", so it does not
  give away answers in the game.
- Groups and chats under 10 messages are not shown: the questions do not suit them.
- The look is simple on purpose. The real design comes in step 7.

**How to test**
- Tests page: "All 53 tests passed".
- Website: choose `fake-data/fake-export-full.zip`, then "Alex Demo". Two chats appear.
- Then a real export, on a laptop and a phone.

## Step 2: Reading and stats

**What changed**
- New code reads chats, followers and your profile from the export zip, and
  calculates all the stats the game needs.
- New test page with 44 checks against the fake data.

**Why it differs from the old tool**
- It uses zip.js, which skips photos and videos instead of loading the whole zip.
- Calls, unsent messages and "liked a message" notices no longer count as messages.
  Empty messages (nothing in them at all) do not count either.
- Common words are filtered in English and Bulgarian, in Cyrillic and Latin letters.
- ❤ and ❤️ count as one emoji, and flags are included.
- With only one chat, it no longer guesses who you are.
- Damaged files are reported instead of silently skipped.

**How to test**
- Follow "Run the tests" in README.md. The page should say "All 44 tests passed".

**Not checked yet**
- The Bulgarian wording of notices is a guess until step 3, with a real export.

## Step 1: Safe setup and fake data

- Git ignores zips and export files, so real chats stay out.
- A script makes fake exports with known answers.
- Test: run `python tools/make_fake_export.py`. It should print three `OK` lines.
