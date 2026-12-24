# Changelog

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
  followers get their own page in step 5.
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
- The look is simple on purpose. The real design comes in step 6.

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
