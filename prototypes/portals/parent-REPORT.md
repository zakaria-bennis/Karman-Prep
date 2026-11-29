# Parent portal: final report (2026-11-30)

Branch `claude/parent-portal-d97cb2`, last commit pushed, merged with `origin/claude/overnight-1129`.
No migrations. One local seed: `supabase/seeds/overnight/parent-portal.sql`.

## Built and working, checked in a headless browser on real (local) data

- **Home**: two-word answer (On track, Needs you, Quiet week, Just starting), the week in three lines,
  last 7 days as smooth bars, next session on a living painted photo with Move, guarantee state, score
  against the target, tutor's last note with Write to the tutor. Phone and desktop, dark and light.
- **Progress**: the student's own score graph with the guarantee target dashed across it, Total,
  Reading, Math, spans; SAT countdown; exams with change; skills by level; Working on.
- **Guarantee** (Cohort, Private): points from start to target, each requirement with its count and
  state, what is missing, the three outcomes from `offer.ts`, Full terms.
- **Chat**: tutor notes; the student's tutor chat to read (rejected messages hidden, photos and shared
  questions named only); the family's messages with Write. Sending was clicked through and the message
  appears.
- **Schedule** (Private): next session photo with Move and Can't make it, hours as squares, sessions,
  Book. Move opens the sheet with the session chosen.
- **Account**: plan, Stripe receipts (when Stripe has payments), Stripe portal button, students,
  disconnect (tap twice), send a link, code, parents (of four), daily email time and zone, alerts,
  light or dark, sign out.
- **Day**: the daily email's page, day arrows. Child switch between two children works.
- Old routes redirect: `/dashboard/parent/[id]` and `/dashboard/parent/[id]/report`.

## Built, not checked in a browser

- The first visit with no student (LinkFirst) and the paid-seat link. The Stripe portal button (no
  local Stripe customer). Light mode on Chat, Schedule and Day.

## Not built

A cheer to the student; booking straight into the tutor's calendar (tonight a request to the team);
the `/join/parent/[token]` page in the new look; colleges a score reaches.

## Calls I made

- "Off track" instead of saying the guarantee is lost: the portal warns; the founder decides claims.
- Cohort attendance counts a class as missed only when marked no-show.
- The weekly test counts from the first class or session; the Cohort may miss one week, Private none.
- Parents' Move and Book are requests to the team, answered in Messages.

## New words a parent reads (for approval)

On track. Needs you. Quiet week. Just starting. Starts soon. Needs attention. Off track. Today in detail.
"{Name} practiced N of the last 7 days, Xh Ym in all." "Predicted score N, up N since the first exam."
"No full-length exam yet. The first sets the starting score." "N of N homework done, N late."
"N weeks went without a test." "One week was missed. Take a test this week to make it up."
"This week's test is due by Saturday." "No more classes can be missed."
"90% is needed. N assigned pieces are not done." "Upload the SAT score report, or take the placement exam."
"The target is set by the starting score: an SAT score report, or the placement exam."
"{Name} knows you can read this chat." "After each session, the tutor's note for you appears here."
"Write to us. We answer within a day." "Sent. We usually answer within a day." Move. Can't make it. Book.
"Another parent joins from {Name}'s Settings, under Invite a parent." Card and invoices. Receipt.
"Your student" / "Send them a link. They make their account, connect it to yours and take the free test.
Then their week shows here." I have a code. "Paid. This page fills in once {name} opens their link."

## Screenshots

`prototypes/shots/parent-2026-11-30/` (phone and desktop, dark and light).
