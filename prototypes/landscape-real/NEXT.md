# Where this stands (January 2, 2027)

**Next step: the founder decides when it goes live.** Everything below is done, and the draft pull request is open.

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

## Before it goes live

- Time it on a real iPhone (`node scripts/dev/landscape-speed.mjs --wifi`, then open the address it prints on the phone).
- Firefox 162 draws it on home, pricing and sign-in without an error, and shows the still picture where it cannot draw. Its
  speed has not been measured.
- On a phone at 200 KB a second the page shows and answers as soon as before. The valley comes 2.7 seconds later, over a
  still picture of itself.
- Pull request 995 is inside this one. It must not go live alone: its valley does not start on phones on the sign-in and
  sign-up pages.
- `home-journey-check.mjs` still fails in three places, the same on `main`, and none from the landscape: it asks whether
  the phone menu is gone before its fade ends, it looks for a mark the Reduce motion button does not carry, and
  `/portal` needs a login.
