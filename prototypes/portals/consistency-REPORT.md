# Portal consistency: report (2026-11-30)

Branch `claude/portal-consistency-d15a87`, cut from `claude/overnight-1129`. No pull request, no merge, no
deploy. What differed before: `CONSISTENCY-2026-11-30.md`. How to run it: `consistency-STATE.md`.

## What is true now

- Every bar, ring, bar chart, big number, pill, level mark and empty state in the parent, school, tutor
  and admin portals is drawn by one shared kit, `src/components/portal-kit/`, with the student portal's
  values: 12px bars with squared corners and a hairline edge, the three level greens, the serif for big
  numbers, 20px panel headings, and the student portal's motion.
- The four level names are the same everywhere: Not started, Learning, Understanding, Proficient.
- Numbers read the same everywhere: "62%", "3 of 5", "+12" and "−12", "1h 5m".
- Each portal's own copies were deleted in the same change. Portal code is about 1,100 lines shorter.
- One figure is not in the kit: the admin line chart (`src/app/admin/_portal/ui.tsx`), because the
  student graph needs a student's data. It was restyled to the student graph's line, area and draw.

## Shared files touched

- New: `src/components/portal-kit/kit.tsx`, `levels.tsx`, `format.ts`, `kit.module.css`.
- Student portal: only `src/app/dashboard/student/_portal/Library.tsx`. Its `Pips` and `ringOf` moved
  to `levels.tsx`; the Library imports them back and still exports them. No student CSS changed, so the
  student portal draws exactly as before.
- `src/lib/parent/view.ts`: "Quiet week" is now "Quiet". `src/lib/tutor-portal/rules.ts`: "Gone quiet"
  is now "Quiet".

## Screen by screen

Pictures: `prototypes/shots/consistency-2026-11-30/before/` and `.../after/`, named
`<portal>_<address>-<desktop|phone>-<dark|light>.png`.

### Parent

| Screen    | Pieces before to after | What changed                                                                                                                         |
| --------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Home      | 6 to 4                 | Two by two. The week is bars of real minutes (it was seven on or off pillars). Guarantee is one line under Score. The next session and the tutor's note share one module. Skills is the Library's ring. |
| Progress  | 3 to 3                 | Skills bands and key come from the kit. The big score is the student Progress page's size.                                           |
| Guarantee | 3 to 2 and a fold      | Each requirement has one pill. Outcomes and Terms are folded under "Outcomes". "Ask a question" is "Ask" beside the heading.         |
| Schedule  | 3 to 3                 | Hours are one band (Used, Booked, Left) in place of glowing squares.                                                                 |
| Day       | same                   | Three kit numbers and the bar. "7 of 10", not "7/10". The four level names.                                                          |
| Chat, Account | same               | Headings and buttons only.                                                                                                           |

### School

| Screen     | Pieces before to after | What changed                                                                                                    |
| ---------- | ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Today      | 3 to 3                 | Kit ring, pills and button.                                                                                     |
| School     | 4 to 2                 | The ring sits beside eight weeks of bars. The one-bar score chart became one number.                            |
| Class      | 3 to 3                 | Skills is eight bars in one green (Reading was blue). Homework shows four, then "All".                          |
| Student sheet | same                | Kit numbers, "72%", level squares by Domain with the key.                                                       |
| Assignment | 3 to 1                 | The ring beside who has not finished and the Nudge button. Finished is folded. The live board shows only while a test is open. |
| Billing    | 3 to 1                 | Ring, bill and button together. "How it works" is folded.                                                       |
| Classes, Homework, Teachers | same  | Pieces swapped.                                                                                                 |

Assigning a skill from the skill map: the squares are no longer pressed. An open Domain shows its lowest
skill with "Assign it"; any other skill goes through the page's Assign button.

### Tutor (visuals only, for the session that adds features next)

Files touched, all in `src/app/tutor/_portal/` unless said: `Shell.tsx` (kit root around each page except
Chat), `Bits.tsx` (`Empty` draws the kit's), `BriefTiles.tsx`, `ClassBrief.tsx`, `Today.tsx`, `Pay.tsx`,
`Students.tsx`, `Code.tsx`, `HomeworkList.tsx`, `StudentPage.tsx`, `AssignSheet.tsx`, `Account.tsx`,
`AccountLinks.tsx`, `ClassPage.tsx` (figures and pills swapped for the kit's), `tutorData.tsx` ("In 2h
10m"), `tutor.module.css` (1,616 to 1,342 lines), `src/lib/tutor-portal/rules.ts` (one word). No data
loading, action, prop or route changed.

| Screen  | What changed                                                                                                   |
| ------- | -------------------------------------------------------------------------------------------------------------- |
| Today   | Pills from the kit. The three student counts are plain numbers, not tinted tiles.                              |
| Student | Exam total in the serif with a "+80" pill. Section and skill bars are the kit's. Answer dots became one band.  |
| Class   | Missed-by-students bars and lowest, middle, highest from the kit.                                              |
| Pay     | 4 pieces to 2: the month with its bars, and Payout with the rate under it.                                     |
| Students, Code, Homework | Seat and done bars from the kit.                                                              |

### Admin

| Screen   | Pieces before to after | What changed                                                                                                  |
| -------- | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| Today    | 6 to 4                 | Two by two. One big money number. The long Latest list became the newest four under Sign-ups.                 |
| Person   | 12 to 4 and a fold     | Header, Progress, Money, Work; family, notes and role under More. "See the app as them" is the main button.   |
| Money    | 9 to 2 and 4 folds     | Revenue with its chart, Plans; Refunds, Ahead, Cohort seats and Tutors folded.                                |
| Ledger, Due, Growth | 14 to 8 and 4 folds | Rare tables folded.                                                                                  |
| Classes  | 4 to 3 and a fold      | Finished folded.                                                                                              |
| Private  | 5 to 3 and a fold      | Hours as one band. Tutors folded.                                                                             |
| Questions | 3 to 3                | Eight Domain lines with a bar, each opening its skills (the page was 4,600px tall; it is about 1,000).        |
| Schools, Claims, Leads, Settings, Review | same or one fold | Pieces swapped. No card is tinted any more.                                         |

### Marketing

- SAT Program, For tutors: skill bars are squared, in the level green, and as long as the level word
  says (a third per level).
- For tutors and Schools: "3 of 10" and "22 of 28", not a slash. School squares are the level greens.

## New or changed words a user reads

- Everywhere: "Quiet" (was "Quiet week", "Gone quiet"); "Not yet" (was "Never"); "Done"; "Off track".
- Parent: "Practiced", "Predicted", "Points", "Left", "Right", "Questions" (labels under numbers);
  "Ask"; "Outcomes" (fold); "Book a session"; "Payout" is not here.
- School: "Lowest here: 2 Learning, 2 Not started"; "Practice test average, Nov. Not official scores.";
  "All"; "Free year"; "Free until {date}. Then $X per student a year, billed once a year. Every student
  has a Practice plan of their own."; "Before each renewal we count your seats again, so you pay for the
  students you really have."; on the printed report, "Each square is a skill, at the level most of the
  class is at."
- Tutor: "In 2h 10m"; "3h left"; "−12"; "Payout", "Ready".
- Admin: "All clear"; "In today", "Due this week", "Refunds, 30 days", "Failed, 30 days"; "N more";
  "Guarantee: 40 of 200 points. Started at 1100, target 1300."; "No payments yet.", "None set.", "None
  booked."; "Revenue"; "Churn, monthly"; "Late" (was "Past due"); "Low"; "New"; "Domains"; "Fewest first.
  Open a domain for its skills; a level is in full ink once it has 30."; "12 of 40 read, 9 approved";
  "Needs you"; "Booked", "Done", "Canceled", "Missed" for a session; "42% done".

## Not changed, and why

- **Button color.** Parent and school buttons are the student's green. Tutor and admin main buttons keep
  their accent (gold at night); only their shape matches and their colored shadows are gone. Making them
  green is a brand call for the founder.
- **Tutor Today** still lists some students twice (Needs you, and Students). Removing one is a feature
  call left to the tutor session, as are the blue counts on its week strip and the pink and blue kinds
  on Schedule.
- **The student portal's own bars** still live in its page stylesheets. The kit copies their values; it
  does not replace them, so the approved screens cannot shift. Moving the student pages onto the kit is a
  follow-up.
- **Home page ladder** (`WayArt.tsx`) shows five rungs where the portal has four levels. It is a drawing,
  so it is listed, not redrawn.
- **`src/components/portal/` `Ring`, `SkillSquares`, `primitives`** and **`src/components/site/PortalShot.tsx`**
  are used by no portal. Left in place; deleting them is its own change.
- **Admin workshop pages** (`/admin/questions`, curriculum, jobs and the rest in the old look) were not
  touched beyond the Jobs progress bar.
- **The admin rail says "Karman"** in a different lettering from the other portals' "KARMAN". Seen, not
  changed.
- **Tutor screens show a hydration warning** in development (the red "1 Issue" badge). It was there
  before this work (see the before pictures).

## Checks

- Type check, lint, format and file sizes pass.
- Tests: 11,667 pass and 7 fail. The 7 are all in the calculator's bundle test, which cannot read the
  installed Next version in this working copy (it has no `node_modules` of its own). Nothing here touches
  the calculator.
- Every changed screen was opened on desktop and phone, dark and light, with no console errors and no
  sideways scroll, and every button on 16 screens was pressed by script with no error.
- Not checked: admin screens on a phone and in light mode (the dev server stopped twice; they were
  photographed on desktop dark only). Before pictures are missing for admin Leads and Settings and for
  the tutor's student page.

## Round two (same day, after the merge into `claude/overnight-1129`)

The orchestrating session merged this branch and sent six points from the desktop dark home screens.

1. **Tutor "1 Issue" badge.** It was a hydration warning that only shows with reduced motion on: the
   menu buttons had a press gesture on the server and none in the browser. Fixed in the tutor, school
   and student shells (`whileTap` is always set; the scale is 1 when motion is off). Tutor and parent
   consoles are now clean in every view.
2. **One green.** The kit's ring and "good" pill use the level green (they used a second, vivid green).
   The tutor's "Zoom link" button is the kit's mint.
3. **One wordmark.** `src/components/portal-kit/Wordmark.tsx` draws KARMAN in all five portals. The
   three copies of the "whole word on the closed rail" rule (parent, school, tutor) are deleted; the
   admin's separate lettering is gone.
4. **Admin Today.** Money is the big number and, only when above zero, one red pill for failed
   payments; the rest is behind "Open Money". Sign-ups lost its list of the newest four people (still
   behind "Everyone new"), so Sign-ups and Sessions are the same height and neither is a blank panel.
5. **Parent Home.** The state pill sits beside the heading in This week, Score and the Guarantee's
   Status. Each module spreads its content evenly.
6. **No outlines on empty figures.** The bar, the empty day bar and the ring track are a soft fill of
   the ink, as the student portal's own free-questions bar and homework ring are. Filled day bars lost
   their hairline too. Not changed: the level ring, the level band and the "Not started" square. Those
   are the student Library's own classes and do use a hairline there; changing them would change the
   approved student screens.

Also: every bar in a row of day bars now stands on the same floor, and long rows keep their first and
last labels inside the panel.

Student files touched in this round: `Shell.tsx` only (the press gesture, and the wordmark now comes
from the shared component with the same markup). No student CSS changed.

Checked: admin Today and Money on phone and desktop, dark and light (no console errors, no sideways
scroll); parent and school changed screens in all four views; tutor Today, a student and Pay in all
four views before the wordmark change. Not re-shot after the wordmark change: tutor (the dev server
stopped again); the parent and school rails use the same component and show it correctly.
