# Tutor portal: report (2026-11-30 night)

Built from scratch on the student portal's own world and parts: the live landscape, the glass rail
on a desktop and the bar of five on a phone, the lens that glides, the springs, the sounds, the
Mistake Log's question view and the Schedule's painted places. The old tutor screens are deleted.

## Design and feature calls (mine, for your verdict)

1. **One portal, two menus.** A Karman tutor: Today, Students, Schedule, Chat, Pay. An affiliate
   tutor: Students, Code. On a phone the fifth picture is the tutor's initial (Account), and Pay is
   reached from there.
2. **Today is about the next session.** The next session sits on the same painted place the
   student's Schedule shows for it (same picture, picked by its start time), with "Open brief" and
   "Start session" on it, and "Join on Zoom" ten minutes before. Under it, one list: "Needs you"
   (notes owed to parents, questions students flagged, students slipping).
3. **The brief builds itself** from the student's real answers since the last session: what they
   answered and how many right, what the tutor promised last time ("Next time" on the last note),
   and three things to teach today, each with its reason ("Missed 4 of 6", "Cost 30 points on the
   exam", "Promised last time", "Down to 40% right").
4. **Session mode** puts the student's missed questions in a row, flagged ones first, and shows
   each in the Mistake Log's own question view, big enough to share on Zoom. Each question looked at
   counts as covered.
5. **The parent note is drafted from what was covered.** "End session" opens a note already
   written (skills worked on, questions gone through, homework, next session), plus "Next time".
   One press sends it: to the parent portal's notes, into the next daily report, and by email when
   email is on. It also tells the next brief what was promised.
6. **Homework builds itself from weak skills.** "Assign these" opens with the brief's three skills
   picked; any of the 72 can be found by name; one due date. It lands in the student's Homework as a
   skill set and ticks itself off when the student finishes that set. Nobody marks it.
7. **Slipping** means what the guarantee asks: a cohort student who has missed as many classes as
   it allows (2), under 90% of homework done, or nothing answered for 5 days.
8. **Classes:** attendance is one press per student per class ("Here", "Missed"), and the guarantee
   counts it. "Assign" sets the same skill sets for every student, each tracked on its own, so the
   class page shows who practiced.
9. **Affiliate seats are 40**, as the tutors page promises (the code allowed 50).
10. **Old addresses keep working.** Links in emails and from Stripe and Cal.com go to the new pages.

## Built and working (checked in a headless browser on real local data)

| Screen | Who | Checked |
| --- | --- | --- |
| Today: next session on its painted place, Needs you, This week | Karman tutor | desktop and phone, dark and light, screenshots |
| Students: classes, roster table (predicted, this week, last on, slipping), filters | both | desktop and phone, screenshots |
| Student page: Brief, Homework, Skills (72), Score, Notes | both | desktop, text and clicks |
| Session mode: missed questions in the Mistake Log's question view | Karman tutor (and "Go through misses" for affiliates) | desktop, real questions |
| Parent note: drafted, edited, sent | Karman tutor | pressed through; rows checked in the database |
| Assign homework (student and class) | both | pressed through; arrived in the student's Homework count |
| Class page: attendance, practice, class posts | Karman tutor | desktop, text |
| Schedule (week), Pay (hours, earned, Ready to pay out), Account (look, Cal.com, Stripe, sign out) | Karman tutor | desktop, text |
| Chat (the student portal's own Chat) | Karman tutor | desktop: Maya's real thread shows |
| Students and Code (code, link, seats, remove, plan, billing) | affiliate | phone, text (Students); Code built, not fully pressed |

What the sending of a note writes: `parent_session_notes` (parent portal Messages), the tutor's
`tutor_notes` row (what the daily report quotes), the session's status on `bookings` (and on
`sessions` when linked, which makes it payable), `status_email_log`, and an email to the parents
when email is switched on (it is off locally, so none was sent).

## Built, not checked in a browser

- Remove a student and New code (affiliate), Billing button, Pay out button (Stripe Connect), the
  Cal.com event-type picker, attendance presses (the action is tested for refusals only).
- Phone screenshots of the student page, session mode and Code.

## Not built (next)

1. Open hours set inside Karman. Today students book the times open on the tutor's Cal.com calendar;
   Account connects it.
2. Class notes to parents after a class (the note is Private sessions only).
3. Extra time for a student (the old timing control was removed with the old pages).
4. A Chat badge on the menu for unread messages.
5. The draft for an older session uses today's brief; it is meant to be edited.

## Migrations (local Docker database only, never live)

- `20261130300000_tutor_class_attendance.sql`: `class_attendance` (who came to each class).
- `20261130300100_tutor_affiliate_40_seats.sql`: affiliate seats default to 40; tutors at 50 move to 40
  unless more than 40 students are on their code.

## Shared files changed (small)

- `src/lib/student/homework.ts`: tutor homework on one of the 72 opens that skill and ticks itself off.
- `src/app/api/chat/me/route.ts` and `src/app/dashboard/student/_portal/chatLive.ts`: a tutor with only
  Private students has Chat too.
- `src/lib/tutor-affiliate/rules.ts` (+ tests): seats from `TUTOR_AFFILIATE_PLAN.maxStudents` (40).
- Tests pointing at old tutor addresses updated (`tests/visual/*`, `tests/e2e/portals-mvp.spec.ts`).

## Deleted (replaced)

- After merging `claude/overnight-1129`, admin no longer used the old tutor components, so `src/components/tutor/` (StudentDetailTabs, FlaggedTab, QuizHistoryTab) and the old `src/app/tutor/actions`, `action-schemas` and `timing-actions` files were removed too.

The old `/tutor` pages (staff layout, briefing, student detail tabs, answers, practice review,
status draft, cohort, schedule, earnings, payouts, settings, billing), `src/components/tutor/`,
`src/components/tutor-affiliate/`, `src/lib/educator-briefing/`, the old tutor actions and their tests.
Old addresses redirect (`src/app/tutor/[...old]/page.tsx`).

## Every new sentence a tutor reads (for your approval)

Titles: Today, Students, Schedule, Chat, Pay, Code, Account, Session, Misses, Needs you, This week,
Brief, Teach today, Homework, Skills, Score, Notes, Attendance, Practice, Class posts, Classes, Your
code, Seats, Plan, Booking calendar, Payouts, Ready to pay out, Rate, Hours.

Buttons: Open brief, Start session, Open class, Join on Zoom, Whole week, Assign, Assign these, Message,
Go through misses, End session, Done, Send to parents, Here, Missed, Share link, Link copied, New code,
Remove, Make a new code, Billing, Connect Cal.com, Set up payouts, Finish setup, Open Stripe, Pay out,
Sign out, Try again, Take back.

Lines:
- "Note for Maya's parents" / "Session yesterday" / "Late" / "7 h left"
- "Maya flagged a question" / "Gone quiet", "Homework behind", "Missed classes", "On track"
- "You said you'd cover" / "answered", "right", "days on" / "Missed 2 of 3", "Cost 30 points on the
  exam", "Promised last time", "Down to 40% right", "Stuck at 55% right"
- "Nothing answered since last time. The plan fills in as Maya practices." / "Nothing missed since last time."
- Note draft: "Today Maya and I worked on X and Y." "We went through 6 questions Maya had missed since
  last time." "Homework: X." or "No new homework this time; the Daily 10 keeps going." "Next session:
  Saturday, December 5."
- After sending: "Maya's parents have it" / "By email and in their portal." or "In their portal."
- Assign: "From the brief", "Find a skill", "Due", "Next session", "In 3 days", "In a week", "No skill by
  that name.", "3 skill sets in Maya's Homework", "Due Saturday. Done ticks itself off."
- Class: "No classes missed" / "Missed 1 of 8" / "The guarantee allows 2 missed classes."
- Code: "Students tap your link, or type the code in Settings." / "37 seats left" / "Renews Dec 28." /
  "The plan has ended. Students are on Free until it restarts." / "The old code stops working. Students
  already on it stay." / "Ben moves to the Free plan and the seat opens. Open homework from you is taken back."
- Account: "Students book the times open on your Cal.com calendar." / "Which event is the Karman
  session?" / "Open for booking" / "Pay goes to your bank through Stripe."
- Pay: "No rate set yet. Karman sets it." / "Set up payouts in Account first." / "Nothing to pay out yet."
- Empty states: "All caught up: Notes owed to parents, flagged questions and students who slip show up
  here." "A quiet week." "No students yet." "Nobody is slipping." "No homework yet." "No notes yet."
  "No classes held yet." "No sessions held yet: Hours and pay fill in as you teach." "No chats yet."

## Screenshots

`prototypes/shots/tutor-2026-11-30/` (Today and Students, phone and desktop, dark and light; a student's page on desktop and phone, and session mode on desktop, all dark). The rail shows the word KARMAN, never a lone K.
Scripts to walk it again: `scripts/dev/tutor-walk.mjs`, `tutor-probe.mjs`, `tutor-flow.mjs`
(set `KP_CHROME` to Playwright's headless shell).
