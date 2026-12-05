# The final page: one storyboard (2026-12-04)

Built as a hidden page at `/preview/home`. The live home page is not changed.

## The one idea

**Look through the 280, then fly one day.**

The page opens on a sheet of paper with our sentence printed on it. "280" is cut out of the paper ("points." stays printed beside it, so phones can give the number its own line), and
through the cut you see the peaks above the clouds catching the sunrise. Scrolling dives through the zero into that world, and
the rest of the page is one day of flight: every section flies in from the distance and past you, and the sun
is the page's clock. The sun touches the sea just as the guarantee arrives, printed on the same paper as the
opening, with "+200" cut out to the sunset. The questions come after dark.

Dark mode is the same page as one night: night paper, the stars through the cut, the guarantee under the
northern lights, and first light on the footer.

Three ideas, used fully: **the cut paper** (Window), **one day of light** (One Day), **the flight forward**
(Descent). Wind and Watercolor are left out on purpose: a fourth and fifth idea would make it a sampler.

## Why a stranger gets it in two seconds

The sentence leads and the number is inside it: "Our average student gains **280** points. Yours doesn't have
to be average." The cut is the biggest thing on the screen, but it is never alone: the words before and after
it are on the same sheet, in the same reading line. Under it, in small type, the source exactly as the site
states it: "Karman 1:1 tutoring, median 16 weeks". The first screen is plain HTML on a paper colour, readable
before any script or any 3D starts.

## One motion language

- **One scroll model.** Native scroll, everywhere. No smooth-scroll library, nothing that takes over a
  finger on a phone. The page's scroll position becomes one number, the hour of the day, and each section has
  a fixed hour (the table below). The landscape eases toward that hour on its own, as it already does.
- **One easing family.** Things that arrive by themselves use the site's own `--out` curve
  (cubic-bezier(0.16, 1, 0.3, 1)). Things tied to the scroll have no easing at all: the finger is the easing.
  The one exception is the dive's zoom, which grows exponentially, so every bit of scroll feels the same speed.
- **One type animation.** Words come up from far away: from 92 percent size, a little lower, faint, to their
  place. Nothing types, nothing slides sideways, no letters scramble.
- **One transition grammar: forward.** Things come from far away and leave past you, larger and fading. The
  dive through the zero is the biggest case; every section after it does the same thing, smaller. Nothing
  leaves by sliding off the side.
- **One light.** The words cast shadows from the landscape's own sun. The page's clock works out where that
  sun is at each hour, from the same formula the landscape draws it with: long and warm at sunrise, short at
  midday, long and amber at sunset, faint and blue under the moon. So the whole page sits in one day, not
  only its background.

## The page, top to bottom

The hours are the landscape's route position (0 above the clouds, 1 the open sea). In light mode 0.84 is the
moment the sun touches the horizon.

| Hour | What you see | What it says and does | Jobs kept (JOBS.md) |
|------|--------------|------------------------|---------------------|
| 0 | **The paper.** Cream sheet (night paper in dark mode) filling the screen. "280" cut out; the peaks catching the sunrise show through. | The claim sentence, the source line, **Start free** (`/auth/sign-up`), **The guarantee** (`/guarantee`), the note "100 practice questions and a full-length practice test. No card. No catch." | Section 1, every button. Top bar, menu, skip link, light and dark switch all as live. |
| 0 to 0.12 | **The dive.** Scrolling zooms into the zero's stroke until the world fills the screen. The words and buttons ride the paper and fade. | Nothing new to read: one move. | |
| 0.15 | **In the clouds.** | The opening's second sentence: "We built the SAT prep we wish we'd had: overqualified tutors, a portal that knows exactly what your student gets wrong, and a guarantee with our money on the line." Under it, the promise itself as a link: "Up to +200 points, or your money back." | The claim's lede; the guarantee met in words before the third section. |
| 0.25 | **Morning, the valley opens.** | "We're twelve for twelve." The lanterns rise. The hidden list of school names for screen readers. | Section 2. |
| 0.38 | **Late morning, green valley.** | "Our tutors are overqualified. That's the point." The tutor kinds and the photo arc. | Section 4. |
| 0.52 | **Midday, the fjord.** | "Seven ways we make a skill stick, because one would be lazy." The seven drawings. **See the research we built it on** (`/research`). | Section 5. |
| 0.68 | **Afternoon, the coast.** | "We keep the receipts." The sample rows, the phone, the sample note. | Section 6. |
| 0.80 to 0.88 | **Sunset.** The paper comes back as one sheet and holds still while the sun goes down behind it. "+200" is cut out; the sunset shows through. | "Up to +200 points, or your money back." The one sentence, the three outcomes printed on the sheet, his "Karman" signature, **The guarantee, in full** (`/guarantee`). | Section 3 (moved: see below). |
| 0.95 | **After sunset, blue hour.** | "Go on. Ask us the hard ones." The question clouds and the chat. | Section 7. |
| 1 | **The open sea.** | The footer as live: the huge "Karman" on the horizon, every link, the socials, **Hold the painting still**. | Footer. |

## Choices the founder should know about

1. **The guarantee moves from third to sixth**, so it lands at sunset. The live page puts it right after the
   twelve universities. That is a change to the selling order, so it is his call. The guarantee is still one
   tap from the first screen ("The guarantee" link), and its promise is printed in the clouds right after the
   dive, so a visitor who stops early has still read it. Moving it back is one block of code and four hours
   (noted in the page file); the sunset then lands on the receipts instead.
2. **The stamp goes.** The cut "+200" on the paper does the stamp's job. The stamp's ring words ("or your money
   back") are already the headline.
3. **The middle sections keep his picks, in the new light.** He chose each of these himself from live
   options: the lanterns (out of six), the tutor arc (out of ten, with the motion he described), the seven
   drawings (the dashboard wall, out of five) and the question clouds. He has asked to be asked before anyone
   takes a creative direction for him. So they are kept as they work, and what is new is the page around them:
   they fly in and out with the rest, sit at their hour of the day, and their headings cast shadows from the
   day's real sun. That is not yet a new moment for each section. Below are the ones proposed, for him to
   pick, one at a time:
   - **Proof, at sunrise:** the lanterns light one by one as the sun clears the ridge, then begin to rise.
   - **Tutors, late morning:** the arc turns with the sun, so the photo at the top is the one in the light.
   - **Seven ways, midday:** each drawing seen through its own window cut in a sheet of Karman's paper.
   - **Receipts, afternoon:** one paper till receipt that prints row by row, each gain cut out to the coast.
   - **Questions, after dark:** the clouds lit from below by the last light, then silver under the moon.

## How it is built

- **No three.js and no GSAP.** The landscape is the live one (`src/lib/flight/`, plain WebGL), so the 3D
  library is not needed: three.js would add about 89 KB compressed (measured, 0.187.0). GSAP 3.15 is now free
  for commercial use, including ScrollTrigger, SplitText and Flip, under its "Standard no charge" licence
  (which only forbids building a tool that competes with Webflow). It would add about 28 KB for the core and
  18 KB for ScrollTrigger (measured, gzip). The flights in and out run on the browser's own scroll-driven CSS
  animations instead: zero script, off the main thread. Safari has them from version 26 (iOS 26, September 2025;
  26.4 runs them off the main thread). Older Safari, and Firefox, get the same move from a small script
  (`FlyFallback.tsx`): the same keyframes and ranges as paused Web Animations, timed from one passive scroll
  listener once a frame. Only reduced motion gets the still page.
- **The paper** is a small 2D canvas drawn from the real HTML: the words are laid out as normal text, and the
  canvas cuts the holes exactly where the browser put the numerals. Larger system text, a narrow phone and
  a wide screen all lay out by themselves. Before the script runs, the numerals show as a sky-coloured fill.
- **The clock** uses the landscape's existing "steps" mode: the page tells it the hour as you scroll. Section
  positions are measured once on load and on resize, never during scroll.
- **Phones:** the paper canvas is capped at twice the screen's pixel density and stops drawing once the dive
  is done; the landscape keeps its own pixel budget, sleeps when the tab is hidden, and rebuilds itself if
  the phone takes its graphics context away (pinch-zoom).
- **Reduced motion:** no dive and no flights. The paper is a still sheet that scrolls away like a page; the
  landscape steps between hours with short fades, as the live site does.
- **Search and screen readers:** every heading and sentence is real HTML. The page is `noindex`, linked from
  nowhere, and not in the sitemap.

## The swap, when he says yes

The preview's page file becomes the home page file: move the body of `src/app/(site)/preview/home/page.tsx`
into `src/app/(site)/page.tsx` (keeping the home page's metadata and its Organization JSON-LD), delete the
`preview` folder, and drop its two lines from `src/middleware.ts`. Then delete what only the old opening used
(ClaimPill, Flock, the claim styles), per the rule "replace, do not accumulate".
