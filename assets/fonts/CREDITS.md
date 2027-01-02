# Typefaces

The game is set in the landing page's two typefaces, and the [spec](../../_specs/game-client.md#type-and-colour) says which is for what. Both are under the SIL Open Font License 1.1. Its text, with their copyright lines, is in [font-licences.txt](font-licences.txt), which every build carries beside the page as `font-licences.txt`. Keep it up to date when a typeface changes.

| File | Typeface | Maker | Source | Size |
| --- | --- | --- | --- | --- |
| `sorts-mill-goudy-latin.woff2`, `sorts-mill-goudy-latin-ext.woff2` | Sorts Mill Goudy Regular | Barry Schwartz, 2010 | [@fontsource/sorts-mill-goudy](https://www.npmjs.com/package/@fontsource/sorts-mill-goudy) 6.0.0 | 21 KB and 9 KB |
| `ysabeau-office-latin.woff2`, `ysabeau-office-latin-ext.woff2` | Ysabeau Office, every weight in one file | [The Ysabeau Project Authors](https://github.com/CatharsisFonts/Ysabeau), 2023 | [@fontsource-variable/ysabeau-office](https://www.npmjs.com/package/@fontsource-variable/ysabeau-office) 6.0.1 | 40 KB and 32 KB |
| `ysabeau-office-arrows.woff2` | Ysabeau Office, only the four arrows of the keyboard | The same | Cut from the same package's `symbols` file | 1 KB |

The first four are the packages' files as they are. The last was made with [fontTools](https://github.com/fonttools/fonttools):

```bash
pyftsubset ysabeau-office-symbols-wght-normal.woff2 --unicodes=U+2190-2193 --flavor=woff2 --output-file=ysabeau-office-arrows.woff2
```

Together they have every letter of the three tellings, of both languages of the interface and of most of the corpus. Cyrillic letters and ẽ, which some other tales have, would come in the device's own typeface. So would a breve put on ä, ö or ü as a mark of its own, which these files lack.

[`styles.css`](../../src/styles.css) says which characters come from which file. The logotype ([Logo.tsx](../../src/ui/Logo.tsx)) is drawn from the outlines of Sorts Mill Goudy, as [the app's icon](../app/CREDITS.md) is. The game's [licence](../../README.md#licence) doesn't cover the name Vanahalv.
