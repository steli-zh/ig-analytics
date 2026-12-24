# Plan

Goal: on a phone and a laptop, upload a real Instagram export, play 10
questions, and see correct stats.

## Steps

- [x] **1. Safe setup and fake data.** Git ignores zips and exports. A script
  makes fake exports with known answers.
  *Check: the fake zips exist, and Git ignores a test zip.*
- [x] **2. Reading and stats.** Move over the old tool's logic with the fixes
  below. Test it on a simple page in the browser.
  *Check: the results match `fake-data/expected.json`.*
- [x] **3. Upload and pick a chat, put online early.** Clear errors for HTML
  exports, and support for exports split into several zips.
  *Check: a real export opens on phone and laptop.*
- [x] **4. Game logic.** Choosing questions, scoring and skipping.
  *Check: a plain version plays all 10 questions.*
- [x] **5. Chat stats page.** Opens right after the last question, under the
  score. Moved up from step 7.
  *Check: the numbers match the fake data and look believable for a real chat.*
- [x] **6. Followers page.** Separate from the game. Details below.
  *Check: totals and lists match the fake data, and a followers-only zip works.*
- [x] **7. Design.** Bold colours, one question per screen, animated reveals.
  Includes the stats and followers pages.
  *Check: one screen is approved before the rest is styled.*
- [x] **8. Export guide.** Also covers a followers-only export.
  *Check: a friend can follow the guide without help.*
- [x] **9. Final test.** Compare the stats and follower lists with the old tool,
  explain differences, and confirm that no data is sent out.
- [x] **10. Date slicer.** First and last message date, and a date range for all
  chat stats. The game still uses all dates.
  *Check: a part of the fake chat gives the known numbers.*

### Deeper trends

One section at a time, on the "Deeper trends" screen. Details below.

- [x] **11. Language.** Per word and message; Bulgarian in both spellings.
- [x] **12. Balance.** Who starts and ends, message and word share,
  double-texting, questions asked and answered.
- [x] **13. Timing.** Reply time by person, hour and weekday, long silences and
  who broke them, with and without likely sleep hours.
- [x] **14. Language switching and style.** When each person switches, signature
  words and emoji, shared phrases and who used them first, growing alike.
- [x] **15. Warmth.** Affection, thanks, compliments, apologies, support, plans,
  nicknames, and how each changes. Also if language switches go with affection.
- [x] **16. Friction.** Insults, blame, "always/never", pressure, guilt-tripping,
  controlling questions, repeated unanswered questions, time back to normal.
  Each with a possible innocent explanation and a "not relevant" button.
  Also if language switches go with arguments.
- [ ] **17. Topics.** Frequent topics by period, which appeared or faded.
- [ ] **18. Change over time, and the 5 most unusual findings** for this chat,
  compared with its own baseline. Shown first on the screen.

## Deeper trends details

- Only one-to-one Instagram chats. WhatsApp and groups can come later.
- No AI model and no external service: word lists and counting, in a Web Worker.
- Every finding shows numbers, dates, sample size, confidence (low, medium,
  high) and the messages behind it. Too little data: "not enough data".
- Always both people, and positive patterns too.
- Describe behaviour, never personality. No diagnoses, lie detection, cheating
  predictions or "toxicity score".
- Word trends only for Bulgarian and English. Other languages: only counts and
  times, and the page says so.
- "Not relevant" is forgotten when the page closes, because nothing is stored.
- Sarcasm cannot be found reliably. Lower the confidence when there are hints.
- Negation ("не", "няма", "not") matters from step 15.
- Tests with invented chats: Cyrillic, Latin letters, English, mixed, an
  unsupported language, sarcasm and negation.

## Step 6 details: Followers page

**On the page**
- Totals: followers, following, mutual.
- Three lists: don't follow me back, I don't follow back, mutual.
- Search by username, sort by name or follow date, link to each profile.
- Note: "Based on your export date. Choose All time, or some people may be missing."
- No follower data, or only one of the two lists: explain how to export both.

**Changes to existing code**
- After upload, the player chooses: play the game or see followers. Followers
  does not need "Which one is you?".
- An export without chats is no longer an error if it has follower data. The game
  is then not offered, with a short reason.
- A followers-only export in HTML format gets the "choose JSON" message too.
- `js/read-export.js` keeps the follow dates, not only the names.
- Profile links open in a new tab and do not tell Instagram which site they came from.

**Tests with fake data**
- A new followers-only zip, and different follow dates in the fake exports.
- Totals, all three lists, search, both sort orders, and missing dates.
- Followers-only JSON works, followers-only HTML is explained, and only one of
  the two lists is handled.
- All earlier tests still pass.

## Decisions

- One-to-one chats only, no groups.
- The game asks only about the picked chat. Followers are a separate page that
  shows the answer directly, without a question.
- Texts, photos, voice notes, reels and stickers count as messages. Calls,
  unsent messages and "liked a message" notices do not.
- A new conversation starts after 6 hours of silence. Reply speed is the median.
- Number guesses use a slider, with up to 100 points for closeness. Either/or
  questions give 100 or 0.
- The code can be public. Real chats are never in it.
- Chats need at least 10 messages, with both people writing, to be playable.
- Players can skip the questions at any time and go straight to the stats.
- A question with a tie or missing data is replaced: first by another word
  question, then by longest streak or number of days. Very small chats can have
  fewer than 10 questions.
- Points for numbers: 10% off costs 10 points. Busiest hour: each hour off costs 25.
- Follow date in each list: the date you followed them for "don't
  follow me back", the date they followed you for "I don't follow back", and the
  later of the two for mutual.

## The 10 questions

1. Who sends more messages?
2. How many did you send?
3. How many did they send?
4. How many times did you say "[word]"?
5. The same, with a second word
6. The same, with a third word
7. Busiest texting hour?
8. Most used emoji?
9. Who replies faster?
10. Who starts more conversations?

## Tech

- Plain HTML, CSS and JavaScript. No framework and no build step.
- GitHub Pages for free hosting.
- zip.js, stored with the site, reads only the needed files from the zip.
- A browser rule in the page (Content Security Policy) blocks sending data out.

## Fixes needed when reusing the old tool

- Replace JSZip, which loads the whole zip into memory.
- Write a common-word filter for English and Bulgarian (Cyrillic and Latin letters).
- Ask the player to confirm which person they are.
- Do not count notices as messages, including notices in Bulgarian.
- Count ❤ and ❤️ as one emoji, and include flags.

## Not in version 1

Accounts, database, AI analysis, multiplayer, leaderboards, native app, other
platforms.
