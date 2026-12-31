# Urdu letters that are not cut off

Nastaliq is much taller than Latin letters: a word like گنجینے rises a whole letter size above its line and reaches into the line before. Everything that clips (`overflow`, `line-clamp`, an svg box, a scrolling box) or covers (a picture, a bar, a carved edge) can take the top of a word away, and then it reads as another word.

## Rules

- A text that ends after some lines is a `ClampedText`, never a plain `line-clamp`. It keeps room for the long strokes without taking more space, and makes the lines behind the end invisible.
- Words typed by an admin are shown with `TypedText` (a block) or `Words` (inside a line), so Urdu has its own line height on the English pages too.
- The prayer names on the English Home page are shapes in `urdu-words.ts`. A test measures that every box holds its whole word.

## The check

`scripts/check-urdu-letters.mjs` opens the pages in a real browser: all public pages in both languages at 320, 360, 390, 446 and 1280 px, the menu, the popup, the important notice, the reminders, and the admin panel at 390 and 1280 px. It paints only the Urdu letters, once as the page is and once with everything taken away that clips or covers them. Ink that differs is a fault: a cut letter, or a part of a line that should be hidden. The dark theme is compared by what covers what and where every text stands.

It needs Playwright, which is not a part of this project. Build the site, then start it with made-up Urdu texts, once with short and once with very long ones:

```bash
URDU_TEXTS=long npm run dev:memory -- start -p 3411
```

```bash
PICTURES=/tmp/faults npx -y -p playwright node scripts/check-urdu-letters.mjs http://localhost:3411
```

`1/2` and `2/2` at the end divide the work between two terminals. The whole check takes some minutes.

It does not see letters that leave the screen itself, and it knows only the browser it runs in (Chromium).
