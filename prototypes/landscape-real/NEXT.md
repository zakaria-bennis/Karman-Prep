# Where this stands (January 2, 2027)

**Next step: measure the contrast of the other pages and the footer (step 1 below).** The pictures and films in
`after-2/` are finished, and `main` is joined (the two clashes are settled).

The founder chose "Yes, this direction" for the look in `after/`. He sees the final version once more before it goes live.

## The three improvements

1. **No trees behind the phone heading: done.** Every line of text on the home page passes the contrast check at 320,
   390, 430 and 1440 wide, in both modes.
2. **No birds through the headline or the button: built and tested, and seen right in both films** (`after-2/birds-*.mp4`).
3. **Warmth in the shaded rock by day: done** on every page. The contrast of `/guarantee`, `/pricing`, `/faq`,
   `/about` and the footer has not been measured again since.

Also done: Karman in the lake comes to rest with his eyes open, and a lighter drawing that a weak device turns on by
itself (`src/lib/valley/plain.ts`, 27 to 29% less time per picture).

## Numbers so far

- **Time per picture against `main`, drawn in software:** 46 to 51% less. No real graphics chip has been measured.
- **Download against `main`, home page's valley:** 1.91 MB, up from 1.38 MB.
- **To time old against new on a Mac (Chrome, Safari, then the iPhone simulator):**
  `node scripts/dev/landscape-speed.mjs`. Tried only on Linux, without a graphics chip. The Mac part and the lake are
  untested.

## Left to do, in this order

1. Measure the contrast of the other pages and the footer again (`scripts/dev/landscape-contrast.mjs`).
2. Look at the lighter drawing by eye. It has only been timed.
3. Every check in `CLAUDE.md`, `home-journey-check.mjs` with each failure compared with the old version, and Chromium,
   WebKit and Firefox.
4. Open the draft pull request. It must say that it contains 995, and that 995 must not go live alone: its valley does
   not start on phones on the sign-in and sign-up pages.
