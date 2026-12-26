# The launch version

One branch, `claude/sleepy-knuth-s5t3cm` (pull request 707), holds everything that goes live together. The founder,
December 25, 2026: not yet, "we have a lot more stuff that I want to lump into that update", and it must be "very
easy to actually get that in". Nothing here is published until the founder says yes to this version.

## What is in

- The rebuilt portals, 55 places, the study plan, hands-on lessons (no videos yet), the public pages' new words
- The new explanations (717, with 708, and the display fixes of 733), the home headline (720), the slim cookie note (719)
- Everything already live on `main` up to December 25

## How to add something

1. The founder has approved it, and its own checks pass. GitHub only tests pull requests into `main`, so on a stacked
   branch run them yourself: types, lint, format, sizes, `npm test`, `npm run cf:build`.
2. `launch.sh try <branch>` (on the founder's Mac, `Karman-Prep-ops/deploy/`) says whether it fits.
3. Bring the launch branch into your branch, mend any clash there, test again, then tell START HERE. START HERE joins
   it and adds a line above. Do not merge into the launch branch yourself.

Keep a piece small, and bring the launch branch in often: a branch that waits a week is the one that clashes.

## How to publish (START HERE only, after the founder's yes)

1. `launch.sh status`: joins `main`, every check green. Walk through it on a computer and in the iPhone simulator.
2. Run the "Supabase backup" job on GitHub. The next step refuses without a good backup from the last three hours.
3. `launch.sh go "<the founder's words>"`: merges 707, waits for the database changes, builds, publishes. It stops
   by itself if anything fails; the old site then stays up.
4. If the version holds the 79 skills: move the questions to their new skills at once, with the founder's own yes to
   exactly that (`scripts/bank/move-skills/run.ts`: look first, then `--apply --live`). About two minutes, in small
   pieces. Until it ends the 12 new skills show fewer or no questions; nothing breaks, and it can stop and go on.
5. The switches stay off (`QUESTION_ASK`, `QUESTION_REMIX`, the emails) until the founder turns each one on.
6. Look at the live site: home, sign-up, pricing, one quiz with its explanation, Today, a parent's page, on a phone too.
7. Write the version and its undo in `deploy/history.txt`.

## How to undo

`npx wrangler rollback <the version before>` puts the old site back in about a minute. The new tables may stay: the old
site does not use them. `supabase/rollbacks/` can take each one out again, newest first.

If the questions were moved to the 79 skills, move them back first (`run.ts --undo --live`, same saved file): the old
site does not know the new skills and would leave those questions out until they are back.

## Not proven yet

Real payments, real emails, Cal.com and Zoom, and Chat with a real sign-in.
