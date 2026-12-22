# Student portal walk, 2026-11-29

**Status: finished.** All five plans were walked. Nothing is left for another session.

## How it was walked

- Branch `claude/portal-walk-73f5b3`, cut from `claude/open-tasks` (draft PR 334). No product code was changed.
- Local dev server against the **live** database, with Stripe test keys. One headless Chrome page.
- One test student, `dev_seed_student_mid`. All four seeded students were on Free with no plan of their own,
  so the plan was changed with the portal's own tester switch (Settings, Plan and billing, Testing).
  That switch only shows while the site password is on, so a local-only password was set in the
  worktree's `.env.local` (not committed).
- Dark mode first at 1440 wide and 390 wide (phone), then a light-mode look.
- Screenshots: `prototypes/shots/portal-walk-2026-11-29/` (JPEG, 37 files).

## Before reading: what the menu really is

The brief mentions Today, Class and a Calendar. The portal no longer has those tabs:

- **Free, Practice, Pro:** Library (home), Progress, Mistake Log, Rewards, plus the profile picture
  (Account and Settings). Daily 10 and the daily challenge live inside the Library.
- **Cohort:** Homework (home), Library, Chat, Progress, Mistake Log, Rewards.
- **Private:** Homework (home), Library, Schedule, Chat, Progress, Mistake Log, Rewards.
- Workshops sit in the Library. The calendar is the Schedule tab (Private only).

This matches `plans.ts` exactly on every plan, on both widths.

## 1. The table

Key: **works**, **problems** (works with problems), **broken**, **locked** (locked as designed),
**hidden** (not in this plan's menu, as designed), **not walked**.

| Screen | Free | Practice | Pro | Cohort | Private |
|---|---|---|---|---|---|
| Menu (rail and phone bar) | works | works | works | works | works |
| Welcome (first visit, SAT month) | works | not walked | not walked | not walked | not walked |
| Library home | works | works | works | works | works |
| Section page (Reading and Writing, Math) | problems | problems | problems | works | works |
| Daily challenge (question, explanation, calculator, end screen) | works | works | works | works | works |
| Daily 10 (start page, questions) | works | works | problems | not walked | not walked |
| Skill page and written lesson | works | works | works | works | works |
| Lesson video | problems | problems | problems | problems | problems |
| Skill set (answer, hint, explanation, end screen) | works | not walked | works | not walked | not walked |
| Strategy quizzes, Flashcards, Word Line | broken | broken | broken | broken | broken |
| Endless mode | works | works | problems | not walked | not walked |
| Time trial | works | works | problems | not walked | not walked |
| Workshops | locked | locked | works (none scheduled) | not walked | not walked |
| Full-length exams list and start rule (then one set day; any day since 2026-12-19) | works | problems | works | works | works |
| Placement exam (start, questions, leave) | not walked | not walked | works | not walked | not walked |
| Homework | hidden | hidden | hidden | works (empty) | works (empty) |
| Progress | problems | problems | problems | problems | problems |
| Mistake Log (list, open a missed question) | works | works | works | works | works |
| Rewards (coins, box, wardrobe, characters, passes) | problems | problems | problems | problems | problems |
| Chat | hidden | hidden | hidden | works (empty) | works (empty) |
| Schedule (hours, booking, Add hours) | hidden | hidden | hidden | hidden | works (no tutor) |
| Upgrade sheets | works | works | none (top plan) | none | none |
| Account menu (Settings, light, dark, sign out) | works | works | works | works | works |
| Settings panes | works | works | works | works | works |
| Settings, invite a parent | not walked | not walked | not walked | not walked | not walked |
| Settings, upload SAT score report | not walked | not walked | not walked | not walked | not walked |
| Sign out | not walked | not walked | not walked | not walked | not walked |

"Not walked" in the Practice, Cohort and Private columns for quizzes means the same quiz engine was
already walked on Free and Pro. The plan only changes which screens appear, not the quiz.

## 2. Broken

**B1. Strategy quizzes, Flashcards and Word Line do nothing.** All plans.
- Did: Library, Reading and Writing, More practice, tapped each of the three.
- Happened: nothing. No page, no sheet, no "coming soon".
- Should: open the mode, or say it is coming.
- Cause: the click handler in `src/app/dashboard/student/_portal/practice.tsx` (`Modes`, around line
  600) only handles Endless, Time trials and Full-length exams. The other three have no action.
- Note: a skill page's own "Strategy quiz" row is a different button and was not opened.
- Shot: `free-desktop-more-flashcards.jpg` (the same screen after the tap).

Nothing else was broken. The one 500 error seen during the walk was the internet dropping, not the portal.

## 3. Problems (most serious first)

**P1. The question counts look too high.** Math says "33,616 total math questions". Reading and Writing
says 6,181. The offer says 10,000+ in all. The count probably includes the generated questions that the
admin switch hides. Students may be shown a total they can never reach. Not proved: check where the
section total is counted. Shot: `pro-desktop-library-rw.jpg` (Reading and Writing); Math was seen in text.

**P2. Two different streaks.** Rewards, the Library and the challenge end screen say "1 day streak".
Progress says "0 day streak" on the same day. Progress counts Daily 10 days and the others count the
challenge (`ProgressActivity.tsx` says so), but a student sees two numbers for one word.
Shots: `pro-desktop-light-progress.jpg`, `pro-desktop-rewards.jpg`.

**P3. Rewards "Best day" says 0** while "Earned today" says 53. Seems to leave today out.
`src/lib/portal/rewards.ts` line 225. Shot: `pro-desktop-rewards.jpg`.

**P4. Slow first questions.** Endless took 18 seconds to show its first question; a time trial 11 s;
a skill set 4 to 12 s; the Private Chat and Schedule tabs took 20 to 28 s the first time. A dev server
is slower than the live site, but Endless was slow every time and the other quizzes were not.

**P5. The time trial clock starts low.** The start page said 22 questions in 43:45. The first question
showed 41:45 about 13 seconds later. It looks like two minutes went while the questions loaded. Check
before fixing. Shot: `pro-desktop-timetrial-q1.jpg`.

**P6. Wording slips.** "1 days in a row" on the Daily 10 start page (`DailyStart.tsx` line 68);
"1 days" for longest streak on Rewards; "1 of 1 days practiced" on Progress.

**P7. The lesson video names the tool.** Under every video: "Narrated by Michael, a computer voice
(Kokoro 82M in VoiceStudio)". Saying it is a computer voice is honest; the model and app names mean
nothing to a student. Set in `src/lib/lessons/videos/*.ts`. Shot: `free-desktop-skill-video.jpg`.
The video itself plays with sound and captions.

**P8. The placement exam sheet comes back on every visit** (Cohort and Private, once the placement
exam is started). "Later" hides it until the next visit or the next device. Shot:
`cohort-desktop-placement-sheet.jpg`.

**P9. The "Studying late?" music card covers the page title on phones.** It shows on every page until
dismissed. Shot: `free-phone-rewards.jpg` (the Rewards title is hidden).

**P10. Free's 100 questions include the daily challenge.** The challenge took Free from 100 to 98
questions left. The welcome says "100 questions, 1 full-length exam and the daily challenge", which reads
as if the challenge is extra. Counted on purpose in `src/lib/plans/supabase-source.ts`; a wording or a
rule question for the founder.

**P11. Calculator console error.** Closing the calculator logs a React error ("Attempted to synchronously
unmount a root while React was already rendering", `src/components/calculator/CalculatorLoader.tsx:148`).
Nothing visible breaks. Calculator code is the founder's to approve, so left alone.

**P12. Small things.**
- The daily challenge end screen has a large empty area under the two results. Shot: `free-desktop-challenge-end.jpg`.
- The exam list shows "Admin test switch: off" to the test accounts. Only staff and test accounts see it.
- Settings, Test accounts lists "Student, parent": the `dev_seed_parent` account has the student role in the live database.
- No workshops are scheduled, so Pro sees "None coming up".

Checked and **not** a problem:
- After "Try again" the quiz looked blank in my headless browser. That is the copy guard blurring the
  question when the pointer leaves the page. It clears as soon as the mouse moves. Works as designed.
- No sideways scroll anywhere at 390 or 1440. No cut-off text found.
- Light mode is readable (`pro-desktop-light-progress.jpg`).
- Every console error not listed above came from local-only causes: Clerk's live keys refusing
  localhost, and analytics calls cut short by page changes.

## 4. Fake or placeholder data

None found on the student portal. Every screen showed this student's real data or an honest empty
state. Empty because the test account has no real class or tutor:
- Cohort and Private Chat: "No chats yet".
- Private Schedule: "Nothing open. Matching you with a tutor."
- Homework: "Nothing assigned yet".

The tester switch says this itself ("You're not in a real class, so Chat is empty").

## 5. Plan rules the menu or locks do not follow

The menus follow `plans.ts` on every plan. Free never reaches Homework, Chat or Schedule: those
addresses fall back to the Library. Workshops are locked for Free and Practice and offer Pro only.
The predicted-score lock on Free offers Practice and Pro. All as designed.

Known gaps, confirmed:
- **Practice question gate not built.** Practice sees the same banks as Pro (6,181 and 33,616) with no
  level 7 lock.
- **Practice exam limit not enforced.** Practice lists 20 full-length exams, the same as Pro. The
  Upgrade sheet says Practice has 5. Shot: `practice-desktop-exams.jpg`.
- **The eight quiz engine items** in the memory note were not re-checked one by one.
- **School students have no Homework tab.** No school account was walked.
- **Generated questions:** the admin switch was left on.

## 6. What was not walked, and why

- **Invite a parent, SAT score report upload, school seat dates, student invites.** Their four
  migrations are not on the live database. The panes open; nothing was sent or uploaded.
- **Sign out.** Not pressed, so the local sign-in stand-in would not be disturbed. The button is in
  the account menu and in Settings.
- **The full-length exam calculator and the Math module.** Reaching Math means sitting the 32-minute
  Reading and Writing module. The calculator was opened inside the daily challenge, and it is offered
  in the time trial.
- **The start rule from the inside.** The placement exam opens any day, by design. With it
  started, the list held exam 1 until its set day, which was the rule of the time working. (Since
  2026-12-19 exams start on any day, three at most in any 7 days.)
- **Opening a mystery box.** It costs 250 coins and the student had 53.
- **Paying for hours** (Private, Add hours). The sheet opened with the test card ready; Pay was not pressed.
- **Real Cohort and Private data.** No test student is in a real class or has a real tutor on the live
  database, so class buttons, tutor chat and bookable times could not be seen.
- **Welcome screen on paid plans** (it shows once per account).

## 7. Rows created and removed

All on `dev_seed_student_mid`, all deleted at the end:

| Table | Rows |
|---|---|
| `quiz_runs` | 5 (daily challenge none; Daily 10, endless, time trial, 2 skill sets) |
| `quiz_run_responses` | 9 |
| `quiz_response_signals` | 12 |
| `exam_sittings` (with its responses) | 1 (placement exam) |
| `daily_challenge_answers` | 2 |
| `student_coin_awards` | 2 (22 and 31 coins) |
| `portal_rewards` | 1 |
| `tester_plans` | 1 |
| `analytics_events` | 391 |

Put back: `student_settings.welcomed_at` set to empty again. `users.sat_test_date` was never changed.
A final scan of every table for this student found nothing left from the walk.
`seat_reservations` was not touched. No account was created and no password was typed.

## Fixed (second pass, same day)

Branch `claude/portal-walk-73f5b3`, merged with `claude/overnight-1129` first (so the Practice and Pro
plan limits are in). Before and after shots: `prototypes/shots/portal-fixes-2026-11-29/`.

| Item | Outcome |
|---|---|
| P1 question totals | **Fixed, needs the migration.** See below. |
| P2 two streaks | **Left for the founder.** His Progress spec (2026-11-15) says a Progress day counts only with the Daily 10; the challenge streak drives the coin multiplier (2026-11-20). Both rules are his. A clear way out is to name them: "Daily 10 streak" on Progress, "Challenge streak" on Rewards. That is a copy change, so it needs his yes. |
| P3 "Best day 0" | **Not a bug.** I misread the layout: the number comes before its label. Best day was 22; the 0 was "Boxes opened". |
| P4 slow Endless | **Left for the founder** (a speed task). The server log shows starting a whole-section Endless run took 15.6 s cold and 1.2 s warm, and a section time trial 7.9 s. It loads the whole section's checked bank before the first question. |
| P5 time trial clock | **Not a clock bug.** A section round can be shorter when the bank is thin, and the clock keeps the same pace per question (`src/lib/assembler/time-trial-run.ts`). That round had 21 questions, not the 22 the start page promised: 21 × 1:59 = 41:45. Wording question for the founder: the start page shows the full count before the round is picked. |
| P6 "1 days" | **Fixed.** "1 day in a row" (Daily 10 start), "1 day" (Rewards longest streak, Progress current and longest), "1 of 1 day practiced" (Progress calendar). Shots: `before-daily10-start.jpg`, `after-daily10-start.jpg`, `after-phone-daily10-start.jpg`. |
| P7 tool name under videos | **Fixed.** Now "Narrated by Michael, a computer voice." The tool's name stays in each video's file. Shots: `before-lesson-video.jpg`, `after-lesson-video.jpg`. |
| P8 placement sheet every visit | **By design.** Founder, 2026-11-28 (`Entry.tsx`): it comes back each visit until a score report or the placement exam is in; "Later" holds for the open tab. My walk opened fresh browsers, so it showed each time. |
| P9 music card on phones | **By design.** On a phone it is one short row across the top (founder, 2026-11-26), and it leaves by itself after about six seconds. My screenshots were taken inside those six seconds. |
| P10 challenge counts in Free's 100 | **Left for the founder.** Counted on purpose; the welcome line reads as if the challenge were extra. |
| P11 calculator console error | **Left alone.** The calculator is changed only with the founder. |
| P12 empty end-screen area | **Left for the founder** (design). |
| P12 "Admin test switch" | **By design.** Only staff and test accounts see it. |
| P12 "Student, parent" | **Left alone (live data).** `scripts/seed-dev.mjs` makes `dev_seed_parent` a parent; the live row says student, so some later run changed it. Running `npm run seed:dev` again should put it back; that writes to the live database, so it is not done here. |
| B1 Strategy quizzes tile | **Left for the founder.** Strategy quizzes exist only per skill, at the end of each lesson (his rule, 2026-11-20). The section tile has no quiz behind it; whether it should open the weakest skill's quiz or a list of skills is his choice. Flashcards and Word Line belong to the `flashcards` session. |
| Section 4, fake data | Nothing to fix: none was found. |

### P1 in detail

The totals came from a database view that counted every live question, including the generated ones the
admin switch hides and level 7. The new view `skill72_reachable_counts`
(`supabase/migrations/20261129210000_skill72_reachable_counts.sql`) keeps only what a practice set can
serve: live, ready to publish, the practice pool. It splits that by level, by generated or not, and by
the Practice plan's set. The portal then counts for each student (`reachableCounts` in
`src/lib/bank/skills72.ts`, used in `src/lib/portal/load.ts`):

- generated questions only while the admin switch shows them;
- on Free, Practice and school seats, only the Practice set, levels 1 to 6;
- on Pro and up, every practice question.

Expected after the migration, counted on the live bank today:

| Section | Free, Practice | Pro and up | Shown before |
|---|---|---|---|
| Reading and Writing | about 2,771 | about 4,149 | 6,181 |
| Math | about 2,126 | about 3,171 | 33,616 |

The old view `skill72_live_counts` is dropped in the same migration (nothing else read it).

**Until the migration is applied, the new view does not exist on the live database.** The portal then
falls back to the old offline map it already used when the count was slow. Locally that showed
"5,744 total reading and writing questions" (`after-library-rw.jpg`). So the right numbers appear only
once the branch is merged and the migration runs. I could not show them in a browser tonight.
Unit tests cover the three rules (`src/lib/bank/skills72.test.ts`).

### Checks

- `npx tsc --noEmit`: clean. `src/lib/bank/skills72.test.ts`: 5 of 5 pass.
- ESLint and Prettier: clean on every touched file.
- Browser: a dev server on port 3117, at 1440 and 390 wide, no sideways scroll, no new console errors.
- Rows this pass created (`dev_seed_student_mid`), all removed: 2 challenge answers, 1 coin award,
  1 Daily 10 run, 1 rewards row, 50 analytics events; the welcome flag reset again.
