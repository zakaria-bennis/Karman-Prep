# Free practice test page

The page is `src/components/site/free-test/`. It leads straight with the SAT practice test and offers two ways to begin on its first
screen: the full test or the level check. He took out the hard question to try first, and its explanation, on 2026-12-27.

## What the page may say (read from the code, 2026-12-24)

- Free opens one full-length test, the placement exam, once. 98 questions (90 scored), 2 hours 14 minutes and a
  10-minute break. Module 2 adapts. Calculator and reference sheet in Math.
- It cannot be paused: the clock runs on. It is built from harder questions, so never "the same difficulty as the SAT".
- After it: total, two section scores, eight domains, the skills that cost the most points, colleges beside the score.
- Not there today: going back over each question, and booking a results call from the report. Do not claim them.
- Each card leads to sign-up, then opens its own test (`/onboarding/first-test?test=full` or `?test=short`).
- The score report is made up, and says so. A question from the bank is never shown in public.
- "You'll see your true score and the skills that cost you the most points" is his sentence (2026-12-27).

## The two pictures

The two cards each have a picture of their own, built in 3D (`scripts/site/test-cards`). He turned
down three earlier ideas: two sand clocks (one was only the other made smaller), a sketch beside the finished
valley, and the two real result screens.
