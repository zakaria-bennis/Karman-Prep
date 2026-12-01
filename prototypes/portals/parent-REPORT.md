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

Home: This week. On track. Needs you. Quiet week. Getting started. "N of 7 days". "1h 20m practiced".
Score. Start. Target. Skills: Proficient, Understanding, Learning, Not started, "N of 72". Guarantee.
"+N of +N". "Every requirement kept". "Write to {tutor}". Details. Progress. All. Today. Chat.
Guarantee: Starts soon. On track. Needs attention. Off track. Done. Missed. Not yet. "Ask a question".
Requirement lines: "No starting score yet". "N weeks with no test". "1 week missed: test this week to
make it up". "This week's test due Saturday". "First test due this week". "No more classes can be
missed". "N classes missed, N allowed". "Practice at N%, 90% needed".
Progress: "SAT in N days". "The graph starts after two full exams". "Each full exam shows here with its score".
Chat: "The tutor's note after each session". "{Name} knows you can read this". "We answer within a day".
Schedule: Nothing booked. None yet. Move. Can't make it. Book.
Account: "Billing: {address}". "N of 4. Add one from {Name}'s Settings". Card and invoices. I have a code.

## Round two (2026-11-30, the founder's feedback on Home and Guarantee)

- Home: an even grid (3 by 2 on desktop, 2 columns on a tablet, 1 on a phone), each module one
  figure: the week as filled day bars, the score road, the skill ring, the guarantee, the next
  session, the tutor's note. The guarantee comes right after the week when it needs the parent.
- Guarantee: no tinted card. Status and points beside Requirements in equal columns, one colored mark
  per requirement, outcomes in three columns. Each alert takes its own requirement's color.
- Glass: the student glass at more body (dark 0.70, light 0.74) on parent panels only. Text measured
  on the real pixels with the text hidden: every line 4.5 to 1 or better, dark and light, desktop and
  phone (the only misses were the corners of a pill and lines under the phone bar, not the text itself).
- Progress: the SAT countdown moved into the score piece; Skills and Exams sit side by side.
  Chat notes are an even grid of tiles on desktop. Account is two columns on desktop.
- Before and after: `before-*` and `after-*` in the screenshot folder (Home and Guarantee).

## Screenshots

`prototypes/shots/parent-2026-11-30/` (phone and desktop, dark and light).
