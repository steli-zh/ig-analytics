# Changelog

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
