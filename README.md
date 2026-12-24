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

## Files

- `tools/make_fake_export.py`: makes the fake exports
- `fake-data/expected.json`: the known answers for testing
- `IG Export Studio.html`: the earlier tool that this project reuses code from
