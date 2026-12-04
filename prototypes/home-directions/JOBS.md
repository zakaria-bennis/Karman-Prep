# What the home page does today (the checklist every direction must keep)

Walked on the local dev server (branch from `origin/main` f78cd6f50), 2026-12-04, at 1024 px and checked against
`src/app/(site)/page.tsx`. Every direction keeps all of this; only the look and the motion change.

## Top bar (fixed, travels with the page)
- **Karman** wordmark, links home.
- **The SAT Program** (`/program`), **Private tutoring** (`/private-tutoring`), **Pricing** (`/pricing`): the plan and price entry point. There is no price section on the home page (removed 2026-11-11).
- **Sign in** (`/auth/sign-in`).
- **Get started** (`/auth/sign-up`), the main action. A signed-in visitor sees **Go to your portal** instead.
- **Menu** (phones and tablets): a small sheet with The SAT Program, Private tutoring, Pricing, The guarantee, About, FAQ, Sign in. Closes on its button, a tap outside, a link, or Escape.
- **Skip to content** link for keyboards.
- **Light and dark switch**: a round button at the bottom right; the sun sets or the moon rises. Follows the device until pressed.

## Sections, in order
1. **The claim.** "Our average student gains 280 points. Yours doesn't have to be average." The 280 is a pill with its lettering cut out to the sky. One sentence, **Start free** (`/auth/sign-up`), **The guarantee** (`/guarantee`), and the note "100 practice questions and a full-length practice test. No card. No catch." Birds cross the sky. Plays once per visit.
2. **The proof.** "We're twelve for twelve." One sentence. Thirty university logos on lanterns that rise, bump and can be thrown. A hidden list of the names for screen readers.
3. **The offer.** "Up to +200 points, or your money back." One sentence, a +200 stamp that lands, three outcome cards, his "Karman" signature, **The guarantee, in full** (`/guarantee`).
4. **Who teaches.** "Our tutors are overqualified. That's the point." Five tutor kinds as buttons (PhD students, Medical students, Published writers, Peer-reviewed researchers, Professors) on a turning arc of six photo frames.
5. **How.** "Seven ways we make a skill stick, because one would be lazy." Seven moving drawings (skill practice, written explanations, the Daily 10, the Challenge, time trials, full-length tests, live teaching). **See the research we built it on** (`/research`).
6. **The receipts.** "We keep the receipts." Nine sample student rows beside a phone showing the texts; a tap holds a row; a line says the rows are samples.
7. **Their doubts.** "Go on. Ask us the hard ones." Nine question clouds; tap one and the answer is typed back in a chat.

## Footer (over the landscape)
- The huge "Karman" on the horizon.
- Programs, Free tools, Company and Legal links: Program, Private tutoring, Pricing, Schools, For tutors, The guarantee, About, The research, FAQ, Sign in, Terms, Privacy, Refunds, Cookies.
- Facebook, Instagram, TikTok, YouTube.
- **Hold the painting still** (stops all motion).

## Everywhere
- The live landscape behind the page, flown from above the clouds to the sea by scroll; one day in light mode, one night in dark mode.
- The cookie banner: Allow all, Essentials only, Details (`/cookies`).
- Reduced motion: the camera steps between stops with short fades.
- Search and screen readers: every heading and sentence is real HTML.
