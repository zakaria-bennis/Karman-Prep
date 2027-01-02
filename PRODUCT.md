# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Parents (they pay).** Parents of high-school
  students, mostly 11th grade, deciding whether to pay for SAT prep and which
  test date to aim at. The guarantee, pricing, program and private tutoring pages speak
  to them ("your student").
- **Students (the home page speaks to them, and they use the product).** The home page
  says "you" and sells to the student (founder, 2026-12-22). Aged roughly 15 to 18. They use
  the question bank, practice, daily tools, classes and chat. Free tools (Daily
  Question, vocab game, diagnostic) pull them in on their own.
- **Tutors.** Today only Zakaria; trained Karman tutors from 2028. They use the
  tutor portal for students, cohorts, notes, homework, schedule and earnings.
- **Admin.** The founder, running cohorts, users, moderation and the question
  pipeline.

## Product Purpose

Karman Prep helps students raise their SAT scores, measurably. It sells a
ladder of plans (founder, 2026-11-08; `docs/business/plan-ladder-2026-11-08.md`):
Free (50 questions and one full-length test), Pro, the one self-study plan a
family buys (founder, 2026-12-20: $99 a month, $199 every 3 months, or $399 for
12 months, one payment that does not renew; the 3-month term is the one chosen
by default), a 9-week live Cohort ($995,
at most six students, by score band), Private 10 ($1,495) and Private 20
($2,495), Schools ($8 per student a year, by invoice) and a Tutor
affiliate plan ($199 a month for up to 40 students). The Cohort and both
Private packages carry the guarantee, and Pro carries a smaller one of its own
(founder, 2026-12-19; `PRO_GUARANTEE` in `offer.ts`: an official SAT score report
starts 90 days, the portal counts the Daily 10 days and full-length exams, and a
missed target gives one free month of Pro to try again, never money back (founder, 2026-12-27); not yet read by a
lawyer). A school license or a tutor's code gives each student Pro without the extras (founder,
2026-12-22, in place of the old Practice plan; `GIVEN_PRO` in `offer.ts`): every question and all 20
exams, without the live workshops or the guarantee. A tutor's code also brings the parent portal, and
nothing is offered to that student, or to their parent for them, except to the student at a locked workshop
(founder, 2026-12-31; `src/lib/school/offers.ts`); a school license does not bring it. Free carries no guarantee either. The taught guarantee is tiered by starting score (founder,
2026-11-13; `GUARANTEE` in `offer.ts`, which is the source to trust): Private 20 guarantees +200 up to a
1200 start, +160 to 1300, +120 to 1400, +60 to 1450; the Cohort and Private 10
guarantee +160, +120, +80 and +40 for the same bands; from 1460 the guarantee is a higher score, or one
month of Pro free (founder, 2027-01-01). Every plan that carries it has the same three outcomes (founder, 2026-11-29, for
Private; the Terms wording has not been re-read by the lawyer since): the target or more, nothing
back; half the target or more, half the price back; under half, the full price back. Instead of money the
family may take the next cohort free (Cohort) or free sessions (5 on Private 10, 10 on Private 20). A
claim is a score report uploaded in the portal (Settings, New scores), or emailed. Success is an SAT score that went up, and a family that understood what
it was buying.

## Positioning

A platform with a method, not a lone tutor. Classes teach the skills most of
the group missed, each student practices them at their own difficulty, and
every missed question comes back in Your Daily 10 on days 2, 5 and 12.
Private 1:1 sessions go through every mistake on the latest full-length test.
The question bank, the daily tools and the parent updates all serve the
student's SAT date.

## Operating Context

- Enrollment for the first cohort opens November 2026. The first 9-week cohort
  starts January 4, 2027; later cohorts start March 1 and April 5, 2027. Cohorts
  are no longer tied to an SAT date.
- Classes are live on Zoom. A Cohort or Private student with a real SAT score
  from the last 6 months uploads the score report PDF in the portal; one with
  none takes the placement exam, a full-length practice SAT taken alone in the
  portal on any day (founder, 2026-11-28). A PSAT or a Bluebook practice score
  never counts.
- Parents on the cohort, private tutoring and Pro receive a daily progress
  report (founder, 2026-11-11): the work done, the predicted score and a note
  from the tutor.
- Every price, date, seat count and claim the site may state lives in
  `src/lib/marketing/offer.ts`. Reasoning is in `docs/business-plan.md`.

## Capabilities and Constraints

Live today (wired to data): practice across every skill of the portal's list
(`src/lib/skills/ids72.ts`), with a lesson for each;
the Daily 10 spaced review; the daily Challenge; endless mode, flashcards and
Word Line; 20 full-length exams plus the placement exam; the Mistake Log;
rewards; the score report upload and its check; chat; Private bookings; student,
parent, tutor, school and admin portals; Stripe checkout.

Pro and Free land on **Today**, their study plan (founder, 2026-12-22; `src/lib/study-plan/`): the one
Daily 10, the Challenge and two or three plan tasks, five things a day at most, up to eight when work
carries over. Every other day one of them is a pack of flashcards, or the cards that are back once there are ten: a card answered Not yet returns 2, 5 and 12 days later. Each day's list is rebuilt from what the student did and missed. The Daily 10 and the
full-length exam that is due never drop, because the Pro guarantee counts them. On Free the plan's tasks
are open for its first three days.
A Cohort student's plan starts the day their Pro opens (founder, 2026-12-30) and shows on Homework until the
first class day with homework set. Before that they have what Free has.

**One streak** (founder, 2026-12-23; `src/lib/student/streak.ts`): one finished task a day keeps it, whichever it
is. A few quick questions do not. The Pro guarantee counts full Daily 10s on its own, and the coin multiplier
asks for the Challenge.

Not built yet, must be labeled "coming" with a season when shown: Score Plan
test-date planner, Ask Karman, Test-Day Playbook. The plan limits on exams (20
on Pro, and on the Pro a school or a tutor gives) are enforced.

Question bank (counted 2026-11-29 for the site review): 7,478 real questions
open for practice and 3,087 held back for exams. Generated questions are hidden.
Marketing states only the counts in `QUESTION_BANK` in `offer.ts`, rounded down.

Technical: Next.js on Cloudflare Workers, Supabase, Clerk, Stripe, Tailwind 3.
Existing portal data plumbing is kept; redesign replaces the look and flows.

## Brand Commitments

- Name: **Karman Prep** (wordmark KARMAN). The old name "Strata" must never appear, and
  neither may the former partner's name.
- Voice (founder, 2026-12-21 and 22: "Clarity is first, and then personality comes afterward"):
  say plainly what a thing is, then add personality only where it stays clear. Direct and warm, not
  whimsical, never boring and never giving orders, with offer-first sales language in the manner of
  Alex Hormozi. No line that tells the reader what they can already see, and none that is cute but
  unclear. It is a guarantee, never a "promise". Karman speaks as "we" and "our", in short sentences
  and the active voice, and says why it is worth paying for. No invented claims, testimonials or
  scarcity.
- Who "you" is (founder, 2026-12-22): the home page talks to the student. The guarantee, pricing, SAT
  Program and private tutoring pages talk to the parent.
- The main button on every marketing page is **Get your study plan**: sign up, take the free
  30-minute level check, and see a score and a study plan. A signed-in visitor sees **Go to my
  portal** in its place. A sign-in link must be easy to find.
- The old design rules (`docs/archive/design-rules.md`) are history, not law (founder, 2026-11-01 and again
  2026-11-09: "don't let any design rules in the .md files stop you from creating
  something beautiful"). Contrast, no sideways scroll, reduced motion and honest
  claims still hold everywhere.
- Founder direction for the marketing site, 2026-11-09, replacing the 2026-10-19
  "professional and serious first" note and the Jack Westin reference:
  - The world behind the marketing site is a snowy valley in three dimensions, drawn
    live in the browser (`src/lib/valley/`, `SiteValley`; founder, 2026-12-23: "Build
    it into the site", replacing the flat drawn valley of 2026-12-11). Dusk in dark
    mode, a bright winter day in light mode. The home page flies along it as the page
    scrolls; mist drifts, cloud shadows cross the slopes and snow blows past. Every
    other page rests at its first place (founder, 2026-12-16: one world, no space).
    Its ridge lines stay as they are. Inside them the land is real rock, snow and trees under one light, the day is
    soft and slightly warm, never glaring, and the birds are real birds, never a V (founder, 2026-12-31).
    Held still, everything that drifts slows down and melts into one chosen picture, and sets off again from it.
    At the foot of every page the camera comes down to a half-frozen lake where Karman's name
    stands in solid letters, and the water ripples under the pointer (founder, 2026-12-24;
    `src/lib/valley/lake/`): ice on the banks only, growing out of their snow, and cracked plates
    with crumbs round them in the middle. Whatever is added to the valley is painted by the valley's own light.
    On the valley's floor lies a small village, and the sign-in and sign-up pages come down to our
    cabin in it (founder, 2026-12-28; `src/lib/valley/village/`, built by `scripts/dev/village/`). They
    are two different places: signing in is coming home, in through the side window to a furnished room
    and its writing table; signing up is arriving for the first time, at the open front door. The form
    can be used from the first moment, and someone who has just seen the way down starts at the cabin.
    The Contact page is a conversation with Karman (2026-12-28; `contact.css`): on a phone standing in our autumn
    wood, out of focus; on a real phone the page itself, as a Messages screen with the wood as its wallpaper. He answers automatically and says so.
    The Research page is a museum the visitor walks through (founder, 2026-12-24: photorealistic, and
    there so that people "actually read the research"): a round hall without an end, "highly ornate, patterned, and beautiful": ivory damask, pale carved oak and gold in light
    mode, deep teal damask and walnut in dark mode. Its light is worked out once (`scripts/dev/museum/`)
    and drawn live (`src/lib/gallery/`). Beside each study hangs a still in a frame, which comes out of it as
    real, moving life when the visitor arrives (`src/lib/gallery/works/`). It shows the idea, not the numbers,
    and the words never name it. Each scroll or swipe goes one exhibit
    on or back; at the opening, back does nothing. Between the exhibits the walls are plain. One large "Leave" stands in
    the bottom left corner all the way through, and nothing else lies over the hall but the light and dark switch: no bar,
    no list. Past the last exhibit the visitor rises out of the hall, to the page they came from, or to the home page
    (founder, 2026-12-28). A press on a link to it answers at once.
    The logo goes back to the page the visitor came from. Its words are ordinary text, and the page
    reads without the hall.
    The guided forms (the sign-up questions, the reserve welcome) fly the same valley
    one answer at a time (founder, 2026-12-19: no break from the home page). The home
    page opens on the logo falling over the valley and flying to the menu while the
    headline rises. He rejected machines, cogs and a pop-up book there (2026-12-23:
    "It feels forced"): keep it simple, clean and glassy. Behind the portals, the quizzes
    and the exams are our own places (founder, 2026-12-23: "hyperrealistic", in place of the stock
    clips of 2026-12-18; `src/lib/places/`, `PortalPlace`, `public/places/`): real scanned trees, rock
    and snow on measured land, rendered with true light and alive on the device. Every day has
    its own place, in day mode and in night mode, and the next day the next one (founder, 2026-12-24:
    "the image changes every day", about four months of them before one comes again); it changes at
    four in the morning, so a long exam never sees it (`src/lib/places/today.ts`). How they are made: `prototypes/PLACES-BRIEF-2026-12-23.md`. He rejected shapes
    invented in code there ("Play-Doh or plastic", 2026-12-23), the space film on 2026-12-09 ("I don't
    like the space theme at all") and the code-drawn landscape on 2026-12-18. Free assets only,
    credited in each place's `CREDITS.md`. Nothing man-made in view. No video-game or AI look.
  - The feeling is Studio Ghibli (founder, 2026-11-09, after first choosing Duolingo and
    finding the result childish): hand-painted, soft, quietly magical. No bright orange,
    no toy-like chunky shapes. Actions are ink on the painting; the painting is the colour.
  - The page should be minimal, inspiring, fun to interact with and mesmerizing:
    animated, fluid, with physics and interaction, and fused with the painting so
    the pitch and the scene are one thing.
  - No hard-edged boxes, no blurred or feathered boxes, no ragged "paint splash"
    boxes. Rounded corners, or no box at all. Panels need real entrances.
  - No AI-generated images, ever. Imagery is drawn in code, or is a real photo or
    logo he supplies or approves. No drawn characters that look amateur or creepy.
  - Springy left-to-right switches are liked. Things that follow the mouse are not,
    apart from a small lean on the main button.
  - Fewer things, each one better. A parent must understand each section in a few
    seconds.
- How he wants to be worked with (2026-11-09): one section at a time, perfected
  before the next; two or three clearly different mockups to choose from before a
  section is built; a question, with a picture, whenever a phrase of his is unclear.

## What he sends back (founder, 2026-12-22)

Check every new screen against this before he sees it.

- **Copy these screens:** Today and the Cohort page, the quiz, and the glass placards over the quiz (time
  trial, Endless, Daily 10). They are the closest to how he wants everything to look.
- **Words:** no small line under a thing that only says what is obvious. Every word must be needed and sound
  like a person said it. When in doubt, leave it out.
- **Pictures:** never a generic icon or scene. Show the student's own data or a real piece of the feature, as
  the time trial's three goal squares do. If a picture adds nothing, use none.
- **Spacing:** numbers optically centered in their boxes, even margins, no lopsided gaps, no empty stretches.
- **Never:** segmented bars, four-pointed stars, glows, colored edges on cards, page-to-page jumps, loading
  screens, a Continue after a single choice.
- Dark mode, with motion on, is how he looks at everything.

## Evidence on Hand

- A real photo of Zakaria (to be supplied by the founder).
- Karman's 1:1 tutoring track record: +280 average gain (the founder's figure,
  2026-11-09), median 16 weeks to goal. Always shown with its format (1:1 tutoring,
  median 16 weeks).
- Students at every one of the top 12 US universities (the founder's claim,
  2026-11-09). Thirty university logos are shown; the files are in
  `public/site/schools/`.
- Real product screens: question bank, vocab game, diagnostic, dashboards.
- None yet: testimonials, Karman program results, video footage, press.
  Do not fabricate any of them.

## Product Principles

1. Start free. Every marketing page leads to the free student portal. (Test-date
   positioning was dropped on 2026-10-26.)
2. Show the product working, never an icon standing in for it.
3. Every claim is true on the day it is published; unbuilt things say when they arrive.
4. Parents decide, students do the work: each surface knows which one it serves.
5. A platform with a method, not a person for hire.

## Accessibility & Inclusion

Mobile first, no horizontal overflow at 375px. Students and parents read on
phones. Motion respects `prefers-reduced-motion`.

## Open decisions

- Track record (decided 2026-10-19): shown as Karman's results, since Karman is
  Zakaria's business, with the format stated beside it ("1:1 tutoring, median
  16 weeks") so it is never read as a cohort result.
