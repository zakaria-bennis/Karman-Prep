# Where this stands (paused January 1, 2027)

The founder chose "Yes, this direction" for the look in `after/`. He sees the final version once more before it goes live.

## The three improvements

1. **No trees behind the phone heading: done.** Every line of text on the home page passes the contrast check at 320,
   390, 430 and 1440 wide, in both modes.
2. **No birds through the headline or the button: built and tested in code, seen right in the still pictures.** The
   films that show it in motion are not made yet.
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
- **Joined with pull request 999 in a throwaway copy, before the three improvements:** Reduce Motion worked. Two files
  clash, `home/Flock.tsx` (keep both imports, drop its own `still`) and `home/WayFire.tsx` (from 995, not from here).

## Left to do, in this order

1. Finish `after-2/`: the pictures still missing (light footer and phone pages), both bird films, the phone scroll in dark.
2. Measure the contrast of the other pages and the footer again (`scripts/dev/landscape-contrast.mjs`).
3. Look at the lighter drawing by eye. It has only been timed.
4. Run `home-journey-check.mjs` again. Before the three improvements it passed on tablet and on laptop in dark. These
   failed: laptop light ("holding the painting still is remembered", `/portal` gives 404), phone light (contrast of
   "310" and "FAQ", two menu-closing checks), phone dark (one menu-closing check). On the old version, "310" fails too.
   The others have not been compared with it.
5. Merge the newest `origin/main`, then every check in `CLAUDE.md`, and Chromium, WebKit and Firefox.
6. Join with 999 again, and open the draft pull request. It must say that it contains 995, and that 995 must not go
   live alone: its valley does not start on phones on the sign-in and sign-up pages.
