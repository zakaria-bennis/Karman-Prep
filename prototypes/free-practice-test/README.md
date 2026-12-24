# Free practice test page: three openings (2026-12-24)

For the founder to pick from. Nothing here is on the site. Each is drawn from the site's own frame, fonts and
styles, with no dev server (`source/`). The question and the score report are made up.

- `a-your-score.png`: leads with the score report.
- `b-one-question.png`: leads with one question to answer on the page.
- `c-the-whole-test.png`: leads with the four modules and their times.

## What the page may say (read from the code, 2026-12-24)

- Free opens one full-length test, the placement exam, once. 98 questions (90 scored), 2 hours 14 minutes and a
  10-minute break. Module 2 adapts. Calculator and reference sheet in Math.
- It cannot be paused: the clock runs on. It is built from harder questions, so never "the same difficulty as the SAT".
- After it: total, two section scores, eight domains, the skills that cost the most points, colleges beside the score.
- Not there today: going back over each question, and booking a results call from the report. Do not claim them.
- The button must open the test itself (`/learn/tests` after sign-up), not the 22-question level check.
- `/free-practice-test` is redirected to sign-up in `next.config.mjs`: remove that line when the page is built.
