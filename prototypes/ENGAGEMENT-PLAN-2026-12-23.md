# Engagement plan: the 80 changes, in small steps

Started 2026-12-23. The full list, with why each one is there, is the founder's private page "Karman
engagement list". This file says the order, what is decided, and where each step stands.

## The rule that comes first (founder, 2026-12-23)

Karman is SAT prep. Raising scores comes first at all costs. Do as many of the 80 as possible around that.
Before a change that could weaken practice, exam realism, scoring or the study plan, stop and ask him.

So each item is checked with one question: **does it get the student to more of the right SAT work, or only to
more time in Karman?** If it is only time, or if it could cost accuracy, it waits for his word.

## Two versions

- **Without:** branch `claude/engagement-before`. `main` with pull requests 707, 708, 710 and 659.
- **With:** branch `claude/engagement`, built on top of it.

Nothing here is merged or deployed until he says so.

## What he decided

- **One streak.** One finished task a day keeps it: a Daily 10, a set, a lesson, a pack of cards or the
  Challenge (8). The Pro guarantee still counts full Daily 10s on its own.
- **The Challenge comes first, then the Daily 10.** "The main goal is to get them started with the challenge
  question": about 5 minutes, new every day, the same two for everyone. (It came right after the Daily 10 before
  that.) Its opening also comes up by itself the first time each day, with Take it on and Later.
- **An ending's big button is the next thing on the day, mistakes or not;** Review mistakes stays beside it, smaller.
- **No button floats over the page.** He saw three and agreed it covers the list, is soon ignored, and nags.
- **The Daily 10 keeps its start card.** Two taps (25 is a no).

- **No "3 quick questions" shortcut** for the streak (27 is a no).
- **The exam card's white plate is gone** ("I don't like how jarring the white is"). The due day sits under the
  exam's name, and "Start anyway" is as big as the plate was, see-through by day and by night.
- **One missed day a week is okay.** ("Instead of saying free, say okay.") The first time it happens the student is
  told, with something nice. The Streak saver stays, for a second missed day in the same week.

## The steps

One step at a time: build it, test it, show him before and after, then ask what the next one needs.

| Step | What it is | Items | Where it stands |
| --- | --- | --- | --- |
| 1 | Broken things that stop a student who wanted to go on | 1, 3, 4, 5, 9, 36, 37 | Built |
| 2 | The path: every ending names the next task, always on the screen | 33, 34, 35, 40, 24 | Built |
| 3 | One streak | 8, 26 | Built |
| 4 | One clear first thing to start | 23, 38, 39, 32, 41 | Built |
| 5 | The Mistake Log and exams lead somewhere | 56, 57, 58, 59, 51 | Approved, with the cards' scene (Dec 25) |
| 6 | The other dead ends | 54, 55, 60 to 68 | 54, 55 and 60 built; 61 next; 68 needs his word |
| 7 | What Karman knows about them | 70, 71, 72, 77, 75, 76 | 72, 75, 76 need his word |
| 8 | Characters and rewards | 6, 7, 44 to 50, 52, 53, 73, 74, 28 | 44, 45, 47, 49, 53, 73, 74 need his word |
| 9 | Emails and reminders | 2, 10 to 22 | 12, 13, 18 need his word |
| 10 | Sign-up | 29, 30, 31 | 29, 30 need his word |
| 11 | Measure it | 79, 80 | |
| 12 | Endless hearts and friends | 69, 78 | Both need his word |

42 and 43 stay as they are: both would cost the student a tap or accuracy.

## What step 2 does

- **33.** Every ending's big button is the next thing on Today's list, by name: `nextTask.ts` keeps the order
  (Daily 10, Challenge, then the plan). A tough set is the exception: its lesson comes first. When the day is
  done, or for a student with no list, an ending offers its own steps as before.
- **34.** On a phone that button stays at the foot of the screen; on a computer it is in the answers' pane, at
  its bottom right. Done is a small X.
- **35.** Sent away with Later, the Challenge waits as its card on Today, and in the Library's corner for students
  whose home is the Library. The Daily 10's ending goes straight into it.
- **40.** A perfect set with nothing left that day offers the skill to work on next.
- **24.** On a study plan the full-length exam sits under the day's tasks, and moves to the top on the day it is
  due. It is never hidden or locked. Class and 1:1 students keep it at the top.

## What step 3 does

- **8.** `src/lib/student/streak.ts` is the one rule and `kept-days.ts` the one read. A Daily 10, a set, a lesson,
  a pack of the plan's flashcards, the whole Challenge, a full-length exam or the level check keeps the day. So
  does a review or a time trial of five questions or more. Endless mode does not: three misses end it, which
  would be the shortcut he turned down.
- Every place says the same number the same way ("6 day streak"): Today, the Library, the Daily 10, Progress,
  Rewards' records, the emails. The coin multiplier still asks for the Challenge, and says nothing of a streak.
- One missed day in seven is free (his word, 2026-12-23). The Streak saver is offered only when
  a day would really be lost, never for the free one.
- **26.** Today says "One task keeps your 6 day streak" until the first is done, then "7 day streak". The first
  ending of the day says it too.

## His verdict on steps 1 to 3, and what it changed (2026-12-23)

He went through a page of before and after pictures. Everything not named here he approved as built.

- **Today.** "This week" and its skill bubbles are gone. The count beside Day is red glass, like the quiz's Exit,
  with each number in its true middle (`portal-kit/Numeral.tsx`). The Challenge's card says "1 hard question per
  section".
- **Every ending** (`play/ActivityEnd.tsx`). The result's word is Minecraft's splash line: our own pixel
  letters (`play/pixel-letters.ts`), yellow with a hard shadow, nothing behind them, leaning up over the card's
  top right corner, now and then the top left, beating twice a second at first (`ResultWord.tsx`). A cartoon
  sticker and a glass plate were tried and dropped. Each skill that moved plays in one pill: its name, its card
  changing, bands of light sweeping up or down through the whole pill, a small double arrow left beside the
  level (`WaySweep.tsx`; his pick of three, after a plain arrow that was "a little too lazy"), and the level's
  word turning over (`SkillPill.tsx`). The answers are the quiz's own circles, lighting up in order, and each
  row names its skill, never "Correct" or "Missed". The next step is one big squared button with the website's
  effects and nothing drawn round it.
- **The skill levels were three shades of blue.** Skill cards replaced the names on 2026-12-24: the levels are
  Not started, Bronze, Silver, Gold and Platinum. Lines, rings and squares show them in four shades of blue (his pick
  over the metals, the same evening), and only the cards are metal. Both are in one file: `src/app/level-colors.css`. The Library,
  a skill's page, Progress, the endings, the parent, tutor and school portals and the emails all read it. The Library's
  ring is three quarters as thick as it was (12, from 16), and so are the same rings on Progress and the parent's page.
- **Rewards.** "6 day streak" is back under the multiplier.
- **The Library's icon tiles** are plain glass: their touch of amber read as a murky yellow at night.
- **A level check left halfway.** He asked whether it can happen. It can (Exit, a closed tab, a dead battery), and
  the answers are kept, but it reopened on question 1. It opens on the first question with no answer now.
- **Skill cards, picked over Karman's house (his word, 2026-12-24).** Both were built out as full mockups; he answered
  "Skill cards". They are in the student portal now, in place of the gem and the level-up moment.
  - A skill's level is a metal card. All 72 have their own picture, listed in `SKILL-CARDS-2026-12-24.md`.
  - **They do not take over the Library (his word, the same evening: "This is not like a game, right?").** The Library's
    skills are the plain list again (`LibrarySkills.tsx`), each with its small card where the gem was and its level in
    words, and a thin line on each domain for where its skills stand. Rewards has a quiet section (`RewardsCards.tsx`): how many at each
    metal, the best ones, and See in 3D, which opens every card on the whole screen (`cards/SkillCards.tsx`): a ring in
    3D or a page in 2D with a switch, by domain. One card opens close, turns under a finger and shows its four metals. A
    picture of up to five cards can be shared or saved.
  - A change of level is a scene of its own (`play/CardChange.tsx`): the score, then the scene, then the coins fly and
    the questions light up (his word, 2026-12-25; before, they lit up out of sight behind it). One card at a time, quickly, each large
    and alone in a dark room (his word, 2026-12-25), and the motion says which way it went. Going up, a card gathers
    itself, leaps, spins round in its new metal and slams down in a flash. Going down, its light goes out, it turns away
    with its head hung and comes round in the lower metal, then lifts its head. Under it stands the skill's name in the
    same metal, never the level's (his word, 2026-12-25). It stays put and changes metal in the card's mood: struck by the
    landing, the new metal runs out white-hot from its middle; going down, its shine goes, it sags, and the lower metal
    comes through. The drops go first, so it ends on a rise. A press or a key goes on to the next card, and reduced motion
    leaves it out. Cards never break apart: he turned that down ("the pieces fell
    too softly").
  - The cards are drawn in code: `scripts/art/skill-cards/` (its README says how to build them), served from
    `public/skill-cards/`. Without WebGL 2 the 2D pictures stand in.
  - **Platinum is the top ("the goal is to level your skills up to platinum").** The rule is mine, one step on from his: 6
    right in a row in a set of 8. The Daily 10 lifts a skill to Gold at most, and a miss there takes Platinum down to Gold.
    The study plan and the next set still go to skills below Gold first, so Platinum never holds a weak skill back.
    `20261224120000_skill72_platinum.sql` lets the database hold it. The characters' challenges still ask for Gold.
  - Also his to say: whether a Daily 10 miss keeps lowering a card (it does today).
  - The mockups' source, the house included, stays in `prototypes/skill-cards/`. The house is not being built.
- **His notes on the skill cards' pictures (2026-12-24, built by Claude Duet on `duet/engagement-card-colors`, apart from
  the session's own branch).**
  - The Library's ring says "10.5% skills mastered", not "Platinum". Its key shows each level's small metal card again:
    a blue square beside the word Gold "looks weird". The ring itself stays shades of one blue.
  - Rewards: every card earned turns past as a carousel, Platinum first and down to Bronze ("They continuously
    rotate"). Under twelve cards, or with motion turned off, they stand in a row. The button is "Open gallery".
  - No green in rings and bars: the parent's day ring, the week's bar and the portals' shared bar and ring
    (`portal-kit` Meter and ringFill) are the Silver level's blue. Still green and his to say: the `--p1` to `--p3`
    shades behind charts and calendars, the done rows on the parent's Today, and "+80" beside a score.
- **Next:** step 5, the Mistake Log and exams.

## What step 5 does

- **56.** One button on top of the Mistake Log, "Fix 5 mistakes", with about how long (`MistakeLogFix.tsx`). It starts the
  review that was already there, on just the questions it counts: those whose last answer was wrong, newest first, ten at a
  time ("34 left to fix"). It follows the three menus. A mistake answered right since has a green check and "Fixed"; in a
  sitting's own list it keeps its cross, since that is how it went that day. With none left: "All 12 mistakes fixed". Not
  offered once Free's questions are used up. A review is called "Mistake review" in the log (it was named a skill set).
  On a phone or tablet the button is at the foot of the log, just above the menu bar ("move it down below where their thumb
  is on mobile", founder, 2026-12-24). The log is as tall as the screen there and its list scrolls above the button, so the
  button never covers a row. A phone on its side keeps it on top.
- **57.** An empty log has a next step (`MistakeLogEmpty.tsx`). With nothing answered or nothing missed yet: "Start Daily 10",
  on a phone at the log's foot, where the Fix button is once there is something to fix. Not offered once today's is done or
  Free's questions are used up. Empty bookmarks: "Bookmark one from your last set" (or "exam") opens that sitting's
  questions. It is the quiet button, so the Fix button stays the one main button.
- **58.** The exam results have one button, "Fix what cost you the most points" (`ExamFix.tsx`), under the one list of
  skills. The card that listed the same skills again, "Improve your weakest areas first", is deleted, and so are the
  "Reinforce" pills; a tap on a skill still opens it. What the button opens was his pick (2026-12-24, "Their own mistakes"):
  - up to ten questions missed on that exam, the skill that cost the most first, each with its explanation;
  - only once the exam is finished. One answered right in a review counts as fixed, and once all are: "You fixed every
    question you missed". A review uses up Free's questions, and the button is not offered once those are gone.
  - The three newest finished exams are in the Mistake Log, and their misses count in its Fix button.
  - Exam questions are left out of Chat's question picker, since every student gets the same exams. He was told the risk
    that stays: a student can still pass answers on by other means.
  - What a tutor reads about a student is worked out as before, without the exams.
- The dark mode card of the exam results and the level check is midnight blue, no longer violet (his pick of three,
  2026-12-25). Its rows are mirrored glass that reflects the live place behind it (his pick, "the third option"; `Mirror.tsx`,
  `lib/glass/mirror.ts`): color only in the number, since rows full of color pulled the eye off the button. The glass keeps the
  sky's light but not its pink, so no purple comes back.
- Found on the way: Safari on an iPhone hid the sky film on every start or ending page long enough to scroll. Fixed in
  `stage.module.css` and `endParts.module.css`.
- The finished mirror glass is approved (2026-12-25).
- Every point an exam shows is a multiple of 10, as on the SAT (his rule, 2026-12-25). Skills showed single points
  before; now a section's skills add up to exactly what it lost (`inTens` in `lib/exams/reinforce.ts`).
- 59 is built as version 1 and approved (2026-12-25): with the week's exams used up, "Fix what cost you the most points" takes
  the gray label's place, from the last exam with mistakes left. With none left, the page says when the next one opens.
- A missed skill shows at least 10 points whenever enough tens were lost. In simulated exams skills came out under ten 0 to 2%
  of the time, and about 5% near 800; a Bluebook test of one miss at a time found 10 for every Math
  question, 10 to 20 in Reading and Writing Module 1 and 0 to 30 in its harder Module 2 (`scripts/sat-engine/bluebook`).
- **51.** "You got it back", shown and not said (his word on three pictures, 2026-12-25: "instead of saying it, show it"). The
  ending keeps its numbered rows. A question missed the last time shows that day's red cross joined to today's mark, green
  when it is right now, red when it was missed again (`ThenNow.tsx`). One that was right before, or is new, keeps its plain
  mark. It is on every ending with rows: a review of mistakes, the Daily 10, short endless runs. The last answer before the
  run decides (`answered-before.ts`), finished full-length exams included, never one still being taken.
  - A skill set's ending shows its circles alone again: real sets had come to name the same skill on all eight rows.
- The 80 items in full: `engagement-80-list.html`, in the coordinating session's shared notes folder.

## The streak is a flame (his word, 2026-12-23)

A campfire on Today's card came first, then a clearing by a lake round it. He turned both down: he wants things
"more hyperrealistic", and would "rather just have a really nice flame" that is "small and just serves as an icon":
an ember on a short streak, a roaring flame on a long one, and full, never "like a line". Both are deleted.

- It is burning gas worked out in 3D and recorded as five loops (`scripts/streak-flame`, about a minute to remake),
  shown beside the streak's words by `flame/StreakFlame.tsx`.
- He likes the flame. Under Today's turning line it "doesn't have its own home", so of three places he picked the
  page's top corner, across from "Today": flame, number and words on one line, and the number not loud.
- Days 1 and 2 are a glowing ember, day 3 a small flame, day 7 a middle one, day 14 a large one, day 30 a roar.
- Until the day's first task it burns a little lower. The first time it is seen after that task, it leaps up.
- With motion turned off it is a still picture.
- It is the only flame of the streak now: Today, the quiz endings, the Library, Progress, the Streak saver's question
  (an ember, which flares back up when the day is kept) and the saver's picture on Rewards. It leaps on Today only.

## The first thing on Today (his word, 2026-12-23)

The Challenge is one big solid purple card in the page, with its time and the same Start pill as
every other task, in yellow (a round arrow came first; he wants the Starts consistent). Pressing anywhere on it starts it. Done, the Daily 10 takes its place, as big. Everything after has the plain Start, for Cohort and Private too (41);
the first of those turns bright once both are done. Karman's card is shorter on a phone, so the card sits higher.

- For SAT prep: the Challenge alone keeps the streak, so its ending leads straight to the Daily 10. The Pro guarantee
  still counts full Daily 10s. Watch how many go on, once it can be measured (79, 80).
- A Cohort or Private student's week's exam keeps its own bright Start at the top: it is real test practice.
- The student's email and the parent's list follow the same order.

## The free day, by firelight (his pick of three, 2026-12-23)

The first time the week's free day keeps a streak, Today goes dark. The streak has burned down to its ember, and the
student's own character leaves its circle and blows it back into a flame. "You missed Tuesday" turns to "Your streak
is safe. One missed day a week is okay." Then Start the Daily 10, or Later.

- His words: as it gets brighter "he can see a little bit more in the background", and "I never want it to be so that
  you can see two Karmans". So the page behind is lit by the fire, the circle stands empty and the exam card's
  character is hidden until it goes back.
- Shown once an account (`freeDayShown` in `student_settings.prefs`, no database change), and only when the free day
  kept the whole streak. A second missed day in a week is the Streak saver's.
- That day the Challenge does not open by itself. It waits on its card.
- The code is `flame/FreeDay.tsx`; the fire is recorded by `scripts/streak-flame/relight.mjs`. To see it:
  `/dev/shell?real=0&plan=pro&today=1&page=homework&demo=0&freeday=1`.

## Karman's sixteen feelings (his yes, 2026-12-25)

The finished sixteen are approved for the shared copy, and sixteen is no limit: a new one where a moment asks for it.

His word: one face with the same feeling everywhere makes Karman "almost like a sticker on everything". Now he acts
sixteen, each once, on the screen it belongs to, and then rests at his everyday face. Face and ears only: hands and arms
were drawn and turned down. The face is younger (eyes lower and larger, small nose and mouth, short soft brows, corners a
little rounded), the ears grow out of the head, and the site's still Karman (`Fox.tsx`) is the same drawing. The logo is
as it was.

| Feeling | Where |
| --- | --- |
| Glad | The welcome |
| Curious | The first card of the tour |
| Thinking | "Getting your questions ready" |
| Focused | A set's start |
| Calm | An exam's "Get ready": two slow breaths |
| Stretching | The exam's break |
| Got it | The end of a lesson |
| Overjoyed, proud, one more round, it's okay | A set's ending, by the score |
| Amazed | A prize from the mystery box, which he wears |
| Hopeful | "Keep your streak?" |
| Stern | The chat's warning |
| Confused | A page that is not there |
| Sleepy | Today, with everything done, from 9 at night |

Files: `src/components/portal/karman/`. Never during a question. Asked for less motion, or pinched in, a student sees the
feeling held still. His new word (2026-12-25): the other animals get
the same care as Karman, and what they wear must fit them. After the owl: "Yes, like the owl", for all of them.

**The animals** (`src/components/portal/animals/`). Each has its own head, its own way of moving and its own sixteen
feelings. The owl is in the site. Three things to wear are made solid so far (Wizard hat, Round glasses, Scarf). The
other 97 are still flat drawings: they sit on a plane at the head's own point, turn with it and cast a soft shadow, and
the head turns less while one is on. The fourteen animals still to come keep four simple moods (`play/moods.css`).

## Items to weigh against SAT prep before building

- **44, 45, 53, surprise rewards.** Never inside a quiz, and never for speed or guessing.
- **69, a heart back in Endless.** Only by getting a missed question right.
- **72, "too easy" and "too hard".** It may nudge the plan. It must not let a student skip a weak skill.
- **28, coins for right answers.** Not for a set left on purpose, so finishing still pays more.

## The Library (Dec 23)

Of three filmed versions he picked the two halves and turned down the trail and the constellations ("completely
disregarded the organization that was already created"). What he asked for, and what is built:

- **Three ways in, by how much the student wants to choose.** Start begins right away. Skills opens the
  subject's skills, domain by domain (`LibrarySkills.tsx`). Full library opens everything, as it was.
- **Start follows the study plan** (`src/lib/skills/next-set.ts`): the plan's set for that subject, today's first;
  with none, the skill `workOn` picks (the last exam's costliest, the week's focus, the lowest begun).
- **Start is a rounded rectangle with an arrow** (his pick), the same in every portal: `kit.start` in
  `portal-kit/kit.module.css`. Every kit button took the quiz's 12px corner with it, so two side by side match.
- **The scene.** Reading and Writing keeps the sunset meadow, with a book that looks real. Math is an old stone
  observatory on a rock in the lake, its copper dome open, under the constellations. (A brass orrery stood there for
  a few hours: that was a misreading. He wanted a better observatory, not something else.) Both are modelled and lit in
  code, in Blender: `scripts/art/library/`. Approved the same evening.

The light and dark switch (`components/shared/SunMoonSwitch.tsx`) is a one-to-one copy of a film he sent, measured frame
by frame: 3.9 seconds to dark, 4.2 back, and the page follows when the sun is covered, not at the press
(`skyTime.ts`). It is in the website's corner and in the student, parent and tutor settings.

The same skill is marked "Start here" in its domain's list. "Want more?" on Today has one Start, in the subject with
fewer skills at Gold or better (39). No card lies over the Library on the old Practice plan either: the Challenge opens once a
day, then waits under Today on a subject's page.

The night sky is the live site's own, at his word ("I'd prefer that sky"), drawn sharper on a canvas of its own behind the
land: the same colors, Milky Way and small quiet constellations, with finer dust and more faint stars. A realistic sky
and large mathematical constellations were tried and turned down. The hexagon, the graph and the x of two crossed lines
stay out. The stair to the observatory is real masonry and the signs' glass is clearer. The signs from the dome turn to
stars, and the book's pages only turn forward while its letters fold into paper cranes. Its files: `heroes/nightSky.ts`,
`heroes/constellations.ts`, `heroes/bookLetters.ts`.

His word on Dec 23, late: each half has three ways in, all on its sign: Start, Skills (by domain) and Full library (the
pages he made before). "Want more?" runs the page's full width. The skills page he asked for that night (progress on each
domain, a skill to start at once, how a skill moves up shown before entering it, never a solid white for "selected") is
that list, with the skill cards in it. Still to do here: Karman must become essential to the app. Also a Challenge card with something of its own as the Daily 10 has, and a real
phone.
