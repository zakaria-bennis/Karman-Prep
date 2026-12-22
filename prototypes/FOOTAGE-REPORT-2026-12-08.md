# Filmed descent: first look (2026-12-08)

You picked option 1: real filmed footage that plays as the visitor scrolls. The first version lived on a
test page. On 2026-12-09 you said "Yes, keep going": it is now the real background on PR 469 (see "Made
real" below), and the test page is gone.

## What it is

- **Dark mode** opens in space: black sky, the Earth's glowing edge at the foot of the screen. As you
  scroll, the camera tilts down to the cloud tops, dissolves into a golden sea of cloud at sunrise, sinks
  through the cloud, and comes out over a river valley with mountains around it, at sunset. The camera
  tilts up from the river to level as it settles.
- **Light mode** opens in the upper air at dawn, above the clouds, then goes through white cloud into the
  same valley.
- **The portal** (on its own light or dark film since 2026-12-09) rests on the valley's last frame, with a slow drift and a dusk veil so the
  words stay readable. A stand-in portal screen with invented content is drawn on top.
- **Reduced motion**, or the footer's "Hold the painting still": four still moments instead of motion.
- Every cut hides inside cloud or haze. No sound.

The test page used for this first look (`/dev/footage`) was deleted when the film became the real
background; the film is now seen on the home page and every other page.

## Where the footage comes from

All real film, all free for commercial use, nothing paid. Each Pexels page was checked for an AI label;
none had one. Full list with links: `public/footage/CREDITS.md`.

1. Space: NASA, ISS 4K camera, 2015 (public domain).
2. Golden sea of cloud: Pexels, erfan haghighi.
3. Upper air at dawn: Pexels, abdo alshreef.
4. Through the cloud: Pexels, Rui Veiga.
5. The valley: Pexels, Rui Veiga.

Paid footage was not needed, so no prices were gathered.

## Weight and speed (measured)

| Set | Frames | Download (re-measured 2026-12-09, after the longer light film) |
| --- | --- | --- |
| Dark, desktop (1280x720) | 150 | 2.3 MB |
| Dark, phone (540x960) | 150 | 1.1 MB |
| Light, desktop | 138 | 1.9 MB |
| Light, phone | 138 | 0.9 MB |

- A screen downloads only its own set. The frames start only after the page has finished loading.
- **First frame on screen:** 0.8 to 1.0 s. Measured in Chrome on this Mac, cache off, connection held to
  10 Mbit/s with 0.1 s delay (a typical phone on 4G), from the local test server.
- **All frames in:** 5 to 6 s on that same connection. Until then, scrolling shows the nearest frame
  already in.
- **Smoothness during an 8-second scroll** (Chrome on this Mac, counting every screen frame slower than
  20 ms):

| | Footage page | Live home page today |
| --- | --- | --- |
| Desktop | 1 to 5 of ~1,020 | 25 of ~1,000 |
| Phone size | 1 of ~1,020 | 12 of ~1,020 |
| Desktop, processor slowed 4x | 191 of 923 | 115 of 972 |
| Phone size, processor slowed 4x | 69 of 997 | 32 of 1,012 |

  At full speed it is smoother than today's live page. With the processor slowed four times (a stand-in
  for an older phone) it drops more frames than today's page. Drawing a frame takes under 2 ms. One
  half-second stall appeared once in the first run and did not come back in three more.

## Text contrast (measured on the real pixels)

Same method as before: hide the words, photograph the screen, compare each line with the darkest and
lightest tenth of the pixels behind it. Nine points down the home page, desktop and phone, dark and light,
plus the portal. Script: `scripts/dev/footage-contrast.mjs`.

- The headline, the guarantee, the tutors, the receipts and the footer pass.
- Three real problems were found and fixed: the small print under the phone hero (on the bright Earth),
  the portal's "Today" heading (on the bright sunset sky), and the light-mode footer on phones.
- **Still short:** the university name chips on phones, for a moment, as they pass over the Earth's
  bright edge (dark mode, as low as 2.0 to 1; light mode 3.8 to 1; the live page is 4.2 to 1 there).
- Other short readings ("What if the score doesn't go up?", the "+290" receipts pills, "Read") show the
  same numbers on today's live page, so they are not caused by the footage.

## On your real iPhone (measured later the same day)

Your iPhone (iOS 27.2, Safari) on the cable, the test page driven by Safari's own automation. Each page
was scrolled top to bottom in 8 seconds, three times, after all frames were in. The phone drew at 60
frames a second during the test. Counted: screen frames slower than 20 ms.

| | Run 1 | Run 2 | Run 3 |
| --- | --- | --- | --- |
| Footage, dark | 25 of 439 | 8 of 478 | 9 of 477 |
| Footage, light | 21 of 449 | 12 of 478 | 15 of 475 |
| Footage alone, no page on top | 3 of 481 | 1 of 480 | 1 of 480 |
| Live home page today | 46 of 437 | 137 of 446 | 148 of 180 |

- On the iPhone the footage is much smoother than today's live page. It drops about 2 to 3 frames in a
  hundred once warmed up; today's page drops 10 to 80 in a hundred and gets worse each run.
- The first run of each page has one stall of about a quarter second at the start of the scroll. It
  does not come back on later runs.
- The film itself costs almost nothing (1 frame in 480). What drops frames is the page on top of it.
- First frame on screen: about 0.6 s on the cable. The cable is faster than a phone network, so the
  0.8 to 1.0 s measured earlier on a slowed connection is the fairer number.
- Screenshots: the footage shows cleanly behind every section, dark and light, and behind the portal.

## Not verified

- **An older iPhone:** your phone is new. A phone a few years old is still the real test.
- **Windows, Android and Safari on the Mac:** not tried yet.
- **The live server:** all numbers come from the local test server, which sends larger, unoptimized code
  than the live site does.
- **Faint man-made things:** in the valley shot a small distant town and a gravel pit remain faintly
  visible far away, after cropping out the village. In the light-mode upper air, a few ground lights were
  cropped out.

## Recordings

Four 15-second scroll-throughs (desktop and phone, dark and light), in the shared notes folder under
`footage-recordings/`, and in `~/Documents/Karman-Footage/recordings/`.

## Made real (2026-12-09)

Your four questions were answered this way: the space opening stays as it was; the sun is softened to a
warm glow; the valley shot stays (no other free shot without a road, fields or a town was good enough) and
a band of evening mist now hides the far town; light mode lingers longer in the valley.

- **Where it shows:** the home page flies the whole descent. Every other page, the portals, the quizzes and
  the start-page windows (Daily 10, Endless) rest in the valley with a slow drift. The portal is always
  dark (since changed: the portal follows its own light or dark switch). The sign-up questions fly down one step per answer.
- **What was deleted:** the drawn landscape (`src/lib/flight/`, except the pinch-zoom hold), its textures,
  scripts and tests, and the `/dev/world` and `/dev/footage` pages.
- **Weight:** the film is 0.9 to 2.3 MB per mode and screen shape, fetched only after the page has
  loaded. A resting page downloads a single picture of 6 to 16 KB.
- **Your iPhone, real pages, 8 s scrolls at 60 Hz, late frames (over 20 ms):** home dark 18, 11, 8 of
  about 477; home light 16, 12, 8; Pricing 3, 2, 1 of 480; About 2, 1, 2. The first run on each page
  includes the frames still arriving.
- **Contrast on the real pixels:** subpages in dark mode now get the same dusk veil as the portal (dark
  Pricing went from 40 weak lines to 9), and the footer's night mist starts earlier in light mode. What
  stays under the bar is mostly labels on their own buttons and cards, text caught mid fade-in, or text
  inside a closed panel, not words on the film.
- **Reduced motion:** the drift stops and the home page shows four still moments.
- **Not yet done:** Windows and Android are not tried.

## Pinch-zoom in a quiz (2026-12-09)

iPhone 17 simulator, Safari, a fresh start each run, dark mode, a Reading and Writing quiz on question 1,
pinched to about 5x. Measured: Safari's graphics layer memory (the number that grows under a pinch), with
macOS `footprint` (`scripts/dev/pinch-footprint.mjs` on branch claude/pinch-memory).

| | At rest | Pinched to 5x |
| --- | --- | --- |
| Before PR 469 (old landscape, earlier runs) | 184 to 203 MB | 735 to 937 MB |
| PR 469, first try | 200 MB | 1,090 MB |
| PR 469 with the fix | 199 MB | 732 MB |
| PR 469 with the fix, zoomed back out | | 149 MB |

- The first try was worse: the resting picture kept its slow drift while pinched, so Safari redrew a
  moving full-screen layer at five times its size. The fix holds the picture still while the page is
  pinched bigger (the same hold the old landscape used, `lib/flight/hold.ts`), and lets it drift again at
  normal size.
- With the fix it is no worse than before: 732 MB against 735 to 937 MB.
- No white screen in any run. The text stays sharp at 5x, and memory comes back down when zoomed out.
- Honest limits: one run each, and runs of the same setting differ by up to 200 MB. 2.5x was not measured.
  The simulator is not a phone: your real iPhone was not used.

## Home page: load speed and memory (2026-12-09)

- **Load speed on a slow phone connection** (phone-sized Chrome, slowed the way Lighthouse's mobile test
  slows it, three runs each, main against PR 469, both on the local test server): the main picture
  appears at the same moment (36.5 and 36.6 seconds on the test server's large, unoptimized code; the
  live site is much faster). The page downloads the same before anything appears (572 KB). The film's
  frames, about 1 MB, come in afterwards.
- **iPhone memory on home** (simulator, same method as the quiz): 122 MB of graphics memory at the top
  and 194 MB at the footer, against 294 MB at the footer before PR 469. One run each.
- The live site could not be measured: it is behind the site password.

## Memory across the whole film, after the review (2026-12-09)

The independent review asked whether the film keeps every frame's full picture in memory. Measured on the
local test server, one run each, the home page scrolled top to bottom and back:

| | Top | After the whole film | Back at the top, 30 s later |
| --- | --- | --- | --- |
| Chrome on this Mac, graphics process, all frames kept | 410 MB | 838 MB | 706 MB |
| Chrome, only frames near the camera kept | 411 MB | 881 MB | 769 MB |
| Chrome, film held on its four stills (reduced motion) | 390 MB | 444 MB | 466 MB |
| iPhone 17 simulator, Safari's page, frames near the camera kept | 244 MB | 225 MB | |

- Chrome's graphics memory grows by about 450 MB while the film moves, and gives some back on its own. It
  is Chrome's own picture cache for the drawn frames: keeping only the frames near the camera did not change
  it, and with the film still it grows only about 50 MB.
- Safari does not grow (the same as before the change: 267 and 271 MB).
- The film now keeps only the frames within 12 of the camera, plus every 16th, decoded; the others keep
  their small files and are decoded again when the camera comes near.
- Scrolling back up after the whole film: no late frames in Chrome (worst 18 ms).
- Not measured: a real phone, Windows, Android.

## Second round of readings (2026-12-09, one dev-server run each)

- **Pinch to about 5x in a quiz** (iPhone 17 simulator, invented questions): Safari's graphics memory
  702 MB, no white screen (the first fix measured 732 MB; the old landscape 735 to 937 MB).
- **Chrome on this Mac, graphics process** (top, whole page, back at the top 30 s later): main's old
  landscape 437, 667, 506 MB; the film 411, 881, 769 MB; the film with the canvas kept in main memory
  (`willReadFrequently`) 413, 617, 489 MB, now on par. Scrolling back up: 1 frame over 20 ms, worst 27 ms
  (without it 0 frames, worst 18 ms; main 1 frame, worst 25 ms).
- **Safari with that setting** (simulator, home page): the page 250, 217, 214 MB and graphics layers
  147 to 220 MB, the same as without it (244 to 225 MB; 106 to 211 MB). Kept for every browser. Late frames
  in Safari were not counted.
- **Light-mode portal** (switched with the portal's own Display switch on the test student, then back to
  dark and checked on a reload): the Library, the student's home page, passes on the film (weakest 5.5 to
  1). Under the bar: only "Challenge" and "Start a streak today" on the challenge card's own picture.

## Light-mode portals and the sign-up questions (2026-12-09)

A first reading (light-mode Today and parent Home, weakest 8.2 to 1) did not count: the script set only the
website's light switch, not the portal's, so those pages most likely showed dark mode. Measured again in
the second round (above), with the portal's own switch.

**Sign-up (/onboarding), third round.** The fox's two moments have no card behind their words: the hello
("Welcome. I'm Karman…") and the gap line ("From 1200 to 1600. That's 400 points to gain."). The gap line
rested at 0.5, on grey frames where neither ink reads (2.2 to 1 with dawn ink, 2.9 with night ink; the bar
for large text is 3). The hello rested at 0, where the light film's sky is grey too (2.7 to 1).

Sweeping the dark film under the gap line at every 0.05 (desktop, worst line):

| Position | 0 to 0.15 | 0.2 | 0.25 | 0.3 | 0.35 | 0.4 | 0.5 | 0.6 | 0.65 to 0.75 | 0.85 to 0.95 |
| -------- | --------- | --- | ---- | --- | ---- | --- | --- | --- | ------------ | ------------ |
| Night    | 14.5      | 2.8 | 1.8  | 1.7 | 2.6  | 4.5 | 2.9 | 3.1 | 3.0          | 10 to 12     |
| Dawn     | 1.2       | 1.2 | 6.3  | 6.0 | 4.2  | 1.8 | 2.2 | 3.3 | 4.6 to 5.1   | 1.0 to 1.2   |

Now the hello rests at 0.15 and the gap line at 0.35 (`HELLO_AT`, `GAP_AT` in
`src/app/onboarding/_steps/shared.ts`); the questions share the legs between. The ink switch stays at 0.24,
inside the measured crossover (between 0.20 and 0.25). Every step was measured again at its new resting point,
dark and light, desktop and phone: the weakest headline is 3.8 to 1 (hello, light film), the gap line 4.2 dark
and 16 light, and no line is under its bar. `tests/unit/footage/onboarding-rest.test.ts` holds these readings
and fails if a moment is moved to a point with no reading.

**Reserve welcome (/dev/registration, the same flow with a placeholder reservation).** It has the same two
moments (step 0 hello, step 3 gap line) and drifts 0.04 further while each step is on screen, so each must read
from arrival to rest. Swept every 0.01 with the ink the page gives: the hello reads in the dark film up to 0.18
and fails from 0.19 (2.6 to 1 on a phone at 0.2); in the light film it fails below 0.11 (2.9 to 1) and passes
from 0.12. It now drifts 0.13 to 0.17: worst 14.5 dark and 3.09 light (desktop), 19.7 dark and 3.16 light
(phone). The gap line drifts 0.31 to 0.35: 5.5 on arrival and 3.5 at rest in the dark film (desktop). Not
measured: the reserve gap line in the light film and on a phone (the sign-up's gap line at the same points
reads 3.7 on arrival and 16 at rest in the light film).

**How light mode was set for each reading.** The website (sign-up, reserve) takes light or dark from its own
switch (`karman-site-theme`), or the system setting when there is none; the scripts set the switch and the
browser's colour scheme together. The portal readings used the portal's own Display switch on a seed student,
and the quiz used `/dev/glass-tints?night=0`. From the fourth round, every reading records the page's mode
attribute, the film shown and the words' ink, and none was mixed. The second-round "Challenge" label reading
(1.7 to 1.9) was not repeated with that record; the portal worker reads 5.3 or better in true light mode, so
treat mine as unconfirmed.

**Quiz graph, tick label "2" on a light phone:** not a finding. Both "2" labels there have opacity 0 (hidden on
purpose), so the script measured invisible text.

**Navigation log:** every page navigation was logged with its time in the fourth round. Only the script's own
reloads appeared; no redirect to /onboarding or elsewhere.

**Safari's bar (iPhone 17 simulator, /privacy).** The film stays still when the bar hides: a strip of the
picture at the left edge matches at the same screen position before and after (difference 0.3 to 2.9 of 255
in the middle and lower bands, and no shift matches better). The top band changes only because the header
turns solid once the page scrolls.

**Not checked:** the exam's real module-to-break screen. Full-length exams started only on one set day then (any day since 2026-12-19), and a
sitting writes rows to the live database. The quiz stage letting go is covered by
`tests/unit/footage/footage-hold.test.tsx` and `exam-backdrop.test.ts`. Safari's frame timing was not
measurable in the simulator.

## Questions (answer by number)

1. Does the space opening feel right, or should it stay in space longer before the clouds?
2. The sea of cloud has a very bright sun. Keep it, or soften it?
3. Is the valley right for the ending, knowing a far town is faintly visible? If not, I look for another.
4. Light mode spends little time in the valley before the footer. Fine, or should the valley last longer?
5. Go ahead and make this the real home background (behind your yes to merge and deploy), or another round
   first?

## Fifth and sixth rounds (2026-12-09, early morning)

- **Text sizes.** Every moment (both hellos, both gap lines) is Young Serif 400 at 24 px (390 wide) and 32 px
  (1440 wide): large text, 3 to 1.
- **The reserve gap link.** "Change the scores" (15.5 px, 600, body text, 4.5 to 1) sat under the gap line in
  `color: inherit`, so it stayed ivory over the bright dawn sky: 1.9 to 3.6 in the dark film. It now takes
  the moment's ink and halo. Its readings with dark ink, halo not counted, desktop / phone:

  | Point | Dark film | Light film |
  | --- | --- | --- |
  | 0.33 | 6.09 / 4.92 | 5.00 / 3.06 |
  | 0.34 | 5.16 / 3.93 | 5.72+ / 5.36 |
  | 0.35 | 4.27 / 3.40 | 5.72 / 5.66 |
  | 0.36 | 3.40 / 3.11 | 5.72 / 5.66 |

  On a phone no single point passes both films, so the gap line holds still at its own film's point: 0.33
  dark, 0.34 light (`RESERVE_GAP_AT`). Dark has no measured slack (0.32 not read). With the halo counted the
  link reads 7.7 to 8.4.
- **Slack beside every resting range** (headline, desktop / phone): in the PR body.
- **Reduced motion.** A guided form now rests on its exact point with no glide, instead of one of four stills.
- **Pinched bigger.** The film stops decoding and drawing, closes its decoded frames and pauses downloads; the
  canvas keeps its last frame, so it is there at once when the pinch ends.
- **Where the rest is checked from now on.** `tests/e2e/footage-gap-contrast.spec.ts` reads the gap headline
  and link at each film's rest at 390, 430, 768 and 1440 wide, with motion held and with motion on, in
  GitHub's E2E job. A dev server on this Mac took free memory from 56% to 27% in 30 seconds while other
  sessions were working, so the readings moved there.
