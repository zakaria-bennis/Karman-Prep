# Search pages: handover to the cloud

Written December 25, 2026, on `claude/search-launch` (PR 742). This repository is public, so nothing private is in
here. Tools, saved research and notes are in the private kit, in the folder this session packed.

## Rules that do not move

- A "yes, next state" is a yes to the page. It is never a yes to merge or to deploy. Both need the founder's own word.
- No page of SAT dates, no line that the SAT isn't needed, no copied city pages, no competitor names, no promise
  about rankings, no name of an AI company. Points in tens. Every fact from the state's or the university's own page.
- One state at a time, each shown before the next one starts. One question per message, with full-size pictures and
  GIFs (video files did not show for the founder).

## Where each page stands

The pull requests are stacked, all open: 707, 722, 723, 725, 728, then 742.

| Page                                                                        | Where                | State                                                      |
| --------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------- |
| Eight admissions guides, eight country pages, and their languages           | 728 and the ones below | Approved, not merged                                     |
| SAT Program speed, links between pages, About, share pictures               | 742                  | Approved, not merged                                       |
| Tutors on a phone (the moonrise), "he" and "she" in the tutors' lines       | 742                  | Approved, not merged                                       |
| `/sat-scores/florida`                                                       | 742                  | Approved, after its first chart was turned down and redone |
| `/sat-scores/south-carolina`                                                | 742                  | Approved                                                   |
| `/sat-scores/west-virginia`                                                 | 742                  | Approved December 25 ("Yes, it's good"), with the corrected bill                        |
| `/sat-scores/georgia` | 742 | Approved December 25 ("Yes, next state") |
| `/sat-scores/louisiana` | 742 | Built, held back, waits for his verdict |

## What the founder said

- State pages: "Just make sure that they are really unique to each state, following themes and having logos and
  whatnot. Actually, give cool information and are animated, and just go all out on each single one of the states."
- "It should not be too distracting because, at the end of the day, this is a more informational site, right?" and "it
  should transition very nicely into Karman-Prep and our main CTA."
- "I'm going to let you make the decisions per state. Just make sure there's a night and day mode. They're unique."
- On Florida's first chart: "This part doesn't look right. You have to also make sure that all graphics actually make
  sense and have a purpose, and the site is optimized for both mobile and desktop."
- Florida, South Carolina and Georgia: "Yes, next state", once for each.
- From the search list: "I'll do 1, 3, 4, and 5." Numbers 2 (plain answers near the top), 6 (count visitors from AI) and
  8 to 14 were not picked. Do not build them.
- About: "Yes, they're right". The name under the English guides: "Yes, use my name". A new guide needs to be read first.

## What waits for the founder

- The verdict on Louisiana.
- The word to merge and to deploy, for the whole stack.
- WVU's pages, opened by hand: WVU's site turns away automated readers, so its numbers came from search results of its
  own pages. The list is in `docs/search/states/west-virginia.md`. Do not try to get around the block.
- The U.S. embassy visa pages for eight countries, opened by hand.
- Which language the reader checked: Bangla, Urdu or both.
- A look on a real iPhone.
- The accounts for Search Console and Bing. After a deploy: `npm run search:tell`.

## Next step

1. In the cloud, repeat the Florida check below and write its result beside the Mac's. Stop there.
2. Louisiana is built and waits for his yes. After it: Tennessee, Arkansas, Kentucky, Mississippi,
   Alabama, Texas, Alaska, Nevada. The survey of 49 states is `other-states.md` in the kit; open every source again first.

## How a state page is made

`docs/search/README.md`, "The state pages", and `docs/search/states/<state>.md`. West Virginia is the newest pattern:
facts and words in `src/lib/marketing/search/states/`, the page in `src/components/site/states/`, the scene in
`src/lib/states/<state>/`, its styles in `src/app/(site)/styles/state-<state>.css`. No page words may be functions: that
once stopped the production build. Fetch logos from Wikimedia Commons, list them in `public/site/schools/SOURCES.json`,
and tell the founder which ones.

## How a page is checked

The preview tools are in the kit, folder `preview`. They need no database and no server of the site.

- `ROOT_W=<repo> node build.mjs <repo>` builds the preview. Run it again after every change.
- In the cloud, set `CHROME_PATH=/opt/pw-browsers/chromium`. It draws without a graphics chip, so it is slower, and
  `speed.mjs` means nothing there.
- Sizes: small 360×640, phone 390×844, tab 820×1180, lap 1280×720, desk 1440×900. Each in light and in dark.
- `west.mjs phone:light lap:dark`: every section as a picture. `STILLS=1` retakes `public/states/`.
- `west-end.mjs`: anything cut off, logos, tap sizes, and ten frames of the ending.
- `slowcontrast.mjs <address> <size:mode>`: every line of words measured on the picture behind it. 4.5 is the floor, 3
  for large type. `menu.mjs <address> <size:mode>`: the same for the top menu.
- `scene.mjs <state> <name> "p,rise,night,time;…" 1440x900`: the bare scene on red, so that holes show.
- Look at the full-size pictures as well. The numbers never found a stone floating in a waterfall.
- The preview has no server side. A page is done only when `worker-pages.yml` passes for it on GitHub, with `e2e.yml` and
  `public-audit.yml`: `gh workflow run <file> --ref claude/search-launch`.

## The check to compare: Florida's universities

`ROOT_W=<repo> node florida-check.mjs`. The scene is held at one moment and the score is set to 1300, so both machines
photograph the same thing.

**On the Mac, December 25, 2026, commit 859ae5548.** Nothing too faint, no sideways scroll, no errors, all logos loaded.

| Screen          | Lines | Faintest, light | Faintest, dark | Sideways | Logos    |
| --------------- | ----- | --------------- | -------------- | -------- | -------- |
| small 360×640   | 45    | 8.8             | 8.3            | 0        | 10 of 10 |
| phone 390×844   | 44    | 8.5             | 8.3            | 0        | 10 of 10 |
| tab 820×1180    | 42    | 8.7             | 7.7            | 0        | 10 of 10 |
| lap 1280×720    | 42    | 8.0             | 8.3            | 0        | 10 of 10 |
| desk 1440×900   | 42    | 8.5             | 8.2            | 0        | 10 of 10 |

"Logos" counts the day and the night file of five universities. With 1300: "1300 reaches the range at 4 of 7", the link
says "Get a study plan for 1310", and the water line stands between Central Florida and South Florida. The ten pictures
are in the kit, `preview/mac/`.

**In the cloud:** not run yet.
