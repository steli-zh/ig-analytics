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

This creates two fake exports in `fake-data/`. They are not saved in Git, so run
the command again whenever you need them. The right answers are in
`fake-data/expected.json`, which is saved in Git.

## Run the tests

1. Make the fake data (command above).
2. Start a small local web server in this folder:

   ```
   python -m http.server 8000 --bind 127.0.0.1
   ```

3. Open http://localhost:8000/tests/ in your browser. It should say that all
   tests passed. Press Ctrl+C in the terminal to stop the server.

The computer must be set to the Sofia time zone.

## Files

- `js/read-export.js`: reads chats and followers from the zip
- `js/text.js`: encoding fix, common words, emoji
- `js/stats.js`: calculates the stats
- `tests/`: the test page
- `vendor/zip.js/`: the zip library, stored here so nothing loads from other sites
- `tools/make_fake_export.py`: makes the fake exports
- `fake-data/expected.json`: the known answers for testing
- `IG Export Studio.html`: the earlier tool that this project reuses code from
