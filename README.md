# Instagram chat guessing game

A website where you upload your Instagram export, pick a chat, guess your own
stats, and then see the real answers. Everything runs in the browser.

## Privacy rule

Real chats never go into Git. Keep real exports **outside this folder**.
`.gitignore` blocks zips and export files as a second layer of safety.

## Fake test data

```
python tools/make_fake_export.py
```

This creates seven fake zips in `fake-data/`. They are not saved in Git, so run
the command again whenever you need them. The right answers are in
`fake-data/expected.json`, which is saved in Git.

For the "Deeper trends" screen, `python tools/make_fake_trends.py` makes two more:
a chat with warm messages, jokes and arguments, and a chat where one month is
different. The right answers are at the top of that file.

## Open the website on this computer

1. Start a small local web server in this folder:

   ```
   python -m http.server 8000 --bind 127.0.0.1
   ```

2. Open http://localhost:8000/ in your browser. Opening `index.html` with a
   double click does not work. Press Ctrl+C in the terminal to stop the server.

## Run the tests

1. Make the fake data (command above).
2. Start the local web server (command above).
3. Open http://localhost:8000/tests/. It should say that all tests passed.

The computer must be set to the Sofia time zone.

## Files

- `index.html`, `css/style.css`, `css/game.css`, `js/app.js`: the website
- `js/game.js`: chooses the questions and gives points
- `js/words/`: word lists, one file per language. Edit these to teach the website
  new words
- `js/language.js`, `js/questions.js`, `js/balance.js`, `js/timing.js`, `js/switching.js`, `js/style.js`, `js/topics.js`, `js/changes.js`, `js/warmth.js`, `js/friction.js`, `js/phrases.js`, `js/evidence.js`, `js/trends.js`, `js/trends-page.js`, `js/trends-worker.js`: the
  "Deeper trends" screen
- `js/read-export.js`: reads chats and followers from the zip
- `js/text.js`: encoding fix, common words, emoji
- `js/stats.js`: calculates the stats
- `js/stats-page.js`: draws the chat stats and charts under the score
- `tests/`: the test page, and `check-notices.html`, which finds automatic
  notices that are counted as normal texts by mistake
- `js/followers-page.js`: the followers page
- `js/dom.js`: small helpers for making page elements
- `vendor/zip.js/`: the zip library, stored here so nothing loads from other sites
- `tools/make_fake_export.py`: makes the fake exports
- `fake-data/expected.json`: the known answers for testing
- `tests/compare-old-tool.html`: runs an export through the old tool and the new
  website, and lists differences
- `IG Export Studio.html`: the earlier tool that this project reuses code from
