# The launch version

One branch, `claude/one-copy` (pull request 755), holds everything that goes live together. It took the place of
`claude/sleepy-knuth-s5t3cm` (707) on December 25, 2026, when the founder asked for "one solid copy that we're all
updating up to". The session PUBLISH alone writes to it. Nothing goes live before the founder's own yes to it,
also when it is small and finished.

## What is in

- The rebuilt portals, 55 places, the study plan, hands-on lessons (no videos yet), the public pages' new words
- The new explanations (717, with 708, and the display fixes of 733), the home headline (720), the slim cookie note (719)
- The 80 engagement changes (711), the college scores page (742; its state and country pages were removed December 29), the footer pages (722)
- The AI (721 to 752) with every switch off, the pencil (740), the bank tool (744)
- Everything already live on `main` up to December 25

Held back inside it: every AI switch.

## How to add something

1. The founder has approved it, and its own checks pass. GitHub only tests pull requests into `main`, so on a stacked
   branch run them yourself: types, lint, format, sizes, `npm test`, `npm run cf:build`.
2. `launch.sh try <branch>` (on the founder's Mac, `Karman-Prep-ops/deploy/`) says whether it fits.
3. Bring the launch branch into your branch, mend any clash there, test again, then send PUBLISH the commit. PUBLISH
   joins it and adds a line above. Do not merge into the launch branch yourself.

Keep a piece small, and bring the launch branch in often: a branch that waits a week is the one that clashes.

## How to publish (PUBLISH only, after the founder's yes)

1. `launch.sh status`: joins `main`, every check green. Walk through it on a computer and in the iPhone simulator.
2. Run the "Supabase backup" job on GitHub. The next step refuses without a good backup from the last three hours.
3. Take the draft mark off 755, then `launch.sh go "<the founder's words>" <the commit the founder saw>`: merges it,
   waits for the database changes, builds, publishes. It refuses another commit than the one named, a draft, a check
   that is not green and a `main` that has moved on. It stops by itself if anything fails; the old site then stays up.
4. If the version holds the 79 skills: move the questions to their new skills at once, with the founder's own yes to
   exactly that (`scripts/bank/move-skills/run.ts`: look first, then `--apply --live`). About two minutes, in small
   pieces. Until it ends the 12 new skills show fewer or no questions; nothing breaks, and it can stop and go on.
5. The switches stay off (`QUESTION_ASK`, `QUESTION_REMIX`, the emails) until the founder turns each one on.
6. Look at the live site: home, sign-up, pricing, one quiz with its explanation, Today, a parent's page, on a phone too.
7. Write the version and its undo in `deploy/history.txt`.

## How to undo

`npx wrangler rollback <the version before>` puts the old site back in about a minute. The new tables may stay: the old
site does not use them. `supabase/rollbacks/` can take each one out again, newest first.

If the version going away holds the database change `20270101010000_question_past`, its quizzes keep a short card for
each question, which an older site cannot read: a quiz begun on it would not open. On the founder's word, run
`npx tsx scripts/maintenance/whole-sets.ts --write` once before the rollback and once right after it. Always the old
site first and then the database, never the other way round: the newer code does not run on the older database. Pay made
for classes and workshops stays on record, but the older site cannot pay it out.

If the questions were moved to the 79 skills, move them back first (`run.ts --undo --live`, same saved file): the old
site does not know the new skills and would leave those questions out until they are back.

## Not proven yet

Real payments, real emails, Cal.com and Zoom, and Chat with a real sign-in.
