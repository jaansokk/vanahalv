# The installed app's icon

`icon.svg` is the logotype's first pair, VΛ: a capital V, and the same letter turned by 180° for the A. The outlines are from [Sorts Mill Goudy](https://github.com/theleagueof/sorts-mill-goudy) Regular by Barry Schwartz, under the SIL Open Font License 1.1. The game's [licence](../../README.md#licence) doesn't cover the name Vanahalv.

The PNGs are drawn from it. After a change to it, draw them anew with any Chromium:

```bash
CHROME=/path/to/chrome node scripts/app-icons.mjs
```

| File | Where it shows |
| --- | --- |
| `icon.svg` | A browser's tab, and the question to install the game |
| `icon-192.png`, `icon-512.png` | Android and computers |
| `icon-maskable-512.png` | Android, which cuts it to the phone's own shape |
| `apple-touch-icon.png` | An iPhone's or iPad's home screen |
