# Where this stands (January 2, 2027)

**Next step: all the checks (step 1 below).** The pictures and films in
`after-2/` are finished, and `main` is joined (the two clashes are settled).

The founder chose "Yes, this direction" for the look in `after/`. On January 2 he
said "Yes, this look" to the pictures and films in `after-2/`. The look is settled: change it only where contrast needs it.

## The three improvements

1. **No trees behind the phone heading: done.** Every line of text on the home page passes the contrast check at 320,
   390, 430 and 1440 wide, in both modes.
2. **No birds through the headline or the button: built and tested, and seen right in both films** (`after-2/birds-*.mp4`).
3. **Warmth in the shaded rock by day: done** on every page. No line of text on any page or in the footer reads
   worse for it: the lines that fall short lie on cards, and fell just as short before.

Also done: Karman in the lake comes to rest with his eyes open, and a lighter drawing that a weak device turns on by
itself (`src/lib/valley/plain.ts`, 27 to 29% less time per picture, and by eye the same but for a
little grain in the rock).

## Numbers so far

- **Time per picture, old then new, in ms** (Mac with an M2 Pro, January 2; `main` at `0cf300485` beside `721e1cdeb`). Nowhere
  slower. A real iPhone has not been measured.

| | Chrome | Safari | iPhone 17 simulator |
| --- | --- | --- | --- |
| Opening, dark | 4.47 / 2.58 | 4.40 / 2.45 | 4.75 / 2.60 |
| Opening, light | 4.48 / 2.45 | 4.45 / 2.40 | 4.70 / 2.50 |
| Near the village | 3.00 / 1.91 | 2.70 / 1.85 | 3.00 / 1.85 |
| Further up | 1.91 / 1.53 | 1.90 / 1.45 | 2.15 / 1.55 |
| The footer's lake | 5.33 / 2.47 | 6.05 / 3.20 | 4.75 / 1.95 |

- **Download against `main`, home page's valley:** 1.91 MB, up from 1.38 MB.
- **To time it again:** `node scripts/dev/landscape-speed.mjs`, on a Mac.

## Left to do, in this order

1. `npm run cf:build` and `home-journey-check.mjs` with each failure compared with the old version. The other checks in
   `CLAUDE.md` pass. Firefox has not been tried.
2. Open the draft pull request. It must say that it contains 995, and that 995 must not go live alone: its valley does
   not start on phones on the sign-in and sign-up pages.
