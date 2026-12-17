# Tutor portal: the plan (2026-11-30 night)

Founder: "Make it easy to use for teachers and tutors." Built from scratch on the student portal's
primitives (glass, rail and phone bar, the live landscape, sounds, motion). Old `/tutor` screens are
deleted as their new versions land.

## Who uses it

- **Karman tutors (staff).** Teach cohort classes (up to six, twice a week) and Private 1:1 students.
  Today: David (local test data), later trained tutors.
- **Affiliate tutors.** Pay $199 a month (`TUTOR_AFFILIATE_PLAN`), bring up to 40 students on one code.
  No Karman sessions, classes or pay. The tutors page promises: one code, roster with progress at a
  glance, every skill for every student, assign practice to one student, remove a student, seats used
  and left, billing.

One portal; each tutor sees only what applies (an affiliate never sees Schedule, Classes or Pay).

## Their top jobs (from `prototypes/portal-pain-points-2026-11-17.md`)

1. Walk into a session knowing the student: what they did since last time, what they missed and why,
   what was promised last time, a plan for today. (Pain 9, and "prep is unpaid".)
2. After the session, the parent's update in under a minute, written once. (Pains 1, 2, 6; and the
   Private page's promise "Session statuses sent within 24 hours".)
3. Homework from the student's own misses in a few taps, checked by itself, reporting back. (Pain 4.)
4. Know where every student stands without a spreadsheet; who is slipping. (Pain 5.)
5. Messages and flagged questions in one place. (Pain 6.)
6. A clear week, with moves handled by the rules. (Pains 3, 7.)
7. Hours and pay that are plain. (Pain 8.)
8. In a class: who came, who did the practice. (Pain 10.)

## Menu

Staff tutor: **Today** (home), **Students**, **Schedule**, **Chat**, **Pay** (Classes appear inside
Students as their own rows and pages; a tutor with a cohort also gets **Class** on the rail).
Affiliate: **Students** (home), **Code** (seats, link, billing).
Phone bar: the same, at most five.

## Screens, one job each

- **Today:** be ready for the next session. The next session's brief built from real work, then what
  needs the tutor (notes due, flags, unread, slipping students), then the rest of today.
- **Student:** everything about one student on one page: brief, skills, missed questions, homework,
  notes. Actions: Assign, Note, Message.
- **Session:** during the session, the student's missed questions one at a time, big and clear for a
  shared screen; mark what was covered. Ends with the parent's note drafted from what was covered.
- **Status note:** a drafted note to the parent, edited and sent in one press.
- **Students:** the roster: predicted score, practice this week, last seen, who is slipping.
- **Class:** roster with attendance and practice per student; class homework.
- **Schedule:** the week, sessions and classes; open hours set by the tutor.
- **Chat:** the student portal's Chat (it already serves tutors).
- **Pay:** hours taught and what they pay, this month and last.
- **Code (affiliate):** the code and link, seats used and left, billing.

## Data (to be filled in after the code map)

See `tutor-STATE.md` for what each screen reads.
