# Karman Prep: agent instructions

Karman is a pre-launch SAT prep company run by one founder, Zakaria Bennis. He is not technical. Write to
him in plain language and short sentences. He often dictates by voice, so if a word or number reads oddly,
ask before building on it. His word in chat beats anything written in this repository.

The site is live at karmanprep.com on Cloudflare Workers, with no paying users yet.

## Read only what the task needs

- **What Karman is, who it is for, and the current design direction:** `PRODUCT.md`.
- **Every price, date, plan and claim:** `src/lib/marketing/offer.ts`. Never hard-code one. Open it only
  when the task needs a number.
- **Every word on the marketing site:** `src/lib/marketing/site-copy.ts`.
- **What is still open before launch:** `prototypes/SHIP-LIST-2026-12-31.md`. Check `git log` for anything
  merged since it was last counted.
- **How the home page and the portals were built, and why:** `prototypes/HANDOVER-home-2026-11-09.md` and
  `prototypes/HANDOVER-portal-2026-11-14.md`. Read the portal one before portal work. Both are history in
  places: where one disagrees with `PRODUCT.md` or the code, trust `PRODUCT.md` and the code.
- **`docs/archive/` is history.** Take no direction from it.

## How to work with the founder

- **One thing at a time.** Finish and show one section before starting the next, even when he sends a
  long list.
- **Show options before building.** Two or three clearly different mockups, at full size. He picks.
- **Ask, with a picture, when a phrase is unclear.** Do not guess and rebuild around the guess.
- **Never restyle an old component and call it new.** He sees it at once.
- **Replace, do not accumulate.** When something is replaced, delete the old version everywhere in the
  same change: code, tests, docs and names.

## Design work

- Load the `impeccable` skill first. Use Mobbin for reference screens and 21st.dev for components.
- The feeling is Studio Ghibli: hand-painted, soft, quietly magical. Behind the marketing site and the
  guided forms is the live 3D valley (`src/lib/valley/`); behind the portals, quizzes and exams are
  our own live places, made from real scans (`src/lib/places/`). Details are in `PRODUCT.md`.
- No AI-generated images on the site. Draw in code, or use a real photo, logo or open-licence
  illustration.
- Watch every animation before showing it (`scripts/dev/motion-sheet.mjs`). Look at full-size
  screenshots, not thumbnails.
- Text sits on a painting, so measure contrast against the real pixels
  (`scripts/dev/home-journey-check.mjs`).
- Every screen works on phone, tablet and desktop with no sideways scroll, and respects reduced motion.
- Click every button and link in a browser before calling a page done.
- The founder reviews pages on the review board: run `node scripts/dev/review-board.mjs` beside the dev
  server and open localhost:4810. His verdict and directions for each page are kept in
  `prototypes/page-review.json`. Wait on `GET /api/wait` for his next direction and answer with
  `POST /api/reply`.

## Branches and the dev server

- **`main` is the only branch that lasts.** Start new work from `main`, on a branch named
  `claude/<short-name>`. A branch lives for one task.
- **End every session by opening its pull request**, and say so in the last message. Leave no unsaved
  files and no work that exists only on this computer.
- **Keep a pull request a draft until he has approved the design.** A draft gets only the type check. The
  full checks start when it is marked ready, so they run once. A repair with nothing for him to look at is
  marked ready at once.
- **After a pull request merges**, GitHub deletes the branch. Remove the working copy and the local branch
  too. Never start a second task on an old branch.
- Dev server: `npm run dev:next`. To sign in locally, set `DEV_IMPERSONATE_CLERK_ID` in `.env.local`,
  then run `npm run seed:dev`. A local database is described in `docs/overnight/local-db.md`.

## Checks before review

Run all of these:

- `npx tsc --noEmit`
- `npm run lint`
- `npm run format:check`
- `npm test`
- `npm run check:sizes`
- `npm run cf:build`

Unused variables and unescaped JSX characters are lint errors. Keep files under about 700 lines. Server
actions validate their inputs with Zod. Migrations go in `supabase/migrations/<YYYYMMDDHHMMSS>_name.sql`.

## Never without the founder

- **Deploying.** The command is `npm run cf:build:release && npm run cf:deploy`, always both together.
  One Worker serves karmanprep.com, so the last deploy wins.
- **Merging to `main`.** It applies database migrations to production.
- **Writing to the live question bank.** Each batch needs his go-ahead.
- **Spending money** on image or video generation.
- **Printing or committing a secret.**

## Marketing honesty

No invented claims, testimonials or scarcity. Label tutoring results with their source ("Karman 1:1
tutoring, median 16 weeks"). Never call a practice test "official".

## Sessions with a narrower job

- **Question import:** read `docs/ingestion/reviewed-import-rules.md` first. Paid AI extraction and
  grading are retired; do not restore them. Publication stays held until the founder approves it.
- **Calculator:** it is finished and lives inside the quiz. If a task does touch it, the design is in
  `docs/superpowers/specs/2026-10-16-calculator-design.md`. Never load, copy or fetch anything from Desmos.
  After editing its styles, run `npm run calculator:build`.
