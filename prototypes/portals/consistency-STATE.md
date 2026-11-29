# Portal consistency: state (2026-11-30)

Branch `claude/portal-consistency-d15a87`, cut from `claude/overnight-1129`. The job: one visual system
across the student, parent, school, tutor and admin portals, and fewer pieces on every screen. What
differs and why is in `CONSISTENCY-2026-11-30.md`.

## The shared kit: `src/components/portal-kit/`

Every figure a portal shows comes from here. The values are the student portal's.

| File             | Holds                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| `kit.tsx`        | `Panel`, `Meter` (the bar), `Split` (a whole in parts, with its key), `Marks` (right on missed), `Ring`, `DayBars`, `Stat`, `Stats`, `Pill`, `Empty`; `kitRoot`, `glass`, and the `kit` class map (`kit.go`, `kit.quiet` buttons) |
| `levels.tsx`     | `LEVELS`, `TOP`, `Pips`, `ringOf`, `LevelBand`, `LevelRing`, `LevelKey`, `LevelSquares`                           |
| `format.ts`      | `pct`, `count`, `outOf` ("3 of 5"), `signed` ("−12"), `money`, `shortDay`, `span` ("1h 5m")                       |
| `kit.module.css` | the styles; motion stops under reduced motion                                                                     |

How a page uses it:

- Put `kitRoot` on the page's root element. It is the student Library's `library` class (the level
  greens, `--go`, corners, `--sq-edge`) plus the kit's tones (`--up`, `--down`, `--warm`, `--mixed`).
  The dark values follow `html[data-kp-mode="dark"]`, so the portal must set that attribute (the student
  portal's `useMode` does).
- The level marks (`Pips`, `LevelBand`, `LevelRing`, `LevelKey`) are the student Library's own CSS
  classes, so there is one definition. They only work under `kitRoot`.
- The kit has no hooks: server pages can draw it.

Student files touched: only `src/app/dashboard/student/_portal/Library.tsx` (`Pips` and `ringOf` moved
to `levels.tsx`; the Library imports them back and still exports them). No student CSS changed.

## Rules for every screen

- No portal draws its own bar, ring, chart, big number, pill, level square or empty state. Delete the
  old one (component, CSS, tests) in the same change.
- Level names: Not started, Learning, Understanding, Proficient. Nothing else.
- Numbers: "62%", "1,240", "3 of 5", "+12" and "−12", "1h 5m", "Nov 5". Never "7/10", never "72 %".
- Status words: On track, Quiet, Stuck, Needs you, Off track, Late, Done, Not yet.
- Panel headings 20/600, one or two words. Big numbers serif (the kit's `Stat`).
- Flat glass. No colored edge, outline, glow or colored shadow. No whole-card tint: a pill, a mark or
  the bar's own color carries the meaning.
- Fewer pieces: group what belongs together, cut what is not needed in ten seconds, one main button,
  equal columns on desktop, one thumb on a phone. Never remove a working action; move a rare one a tap
  deeper (a fold, a sheet, a menu).

## How to run and check

- `.env.local` is copied from `/Users/zakariabennis/Karman-Prep-wt/overnight.env.local` (the local
  Docker database, not production) with `NEXT_PUBLIC_APP_URL=http://localhost:3150`.
- Heavy work (dev server, browser, tsc, tests) needs the slot: `mkdir /tmp/claude-501/kp-heavy-1`,
  `rmdir` it when done.
- Dev server: the `consistency-3150` entry in `.claude/launch.json`
  (`../../../node_modules/.bin/next dev --webpack -p 3150`).
- Switch account: `sed -i '' 's/^DEV_IMPERSONATE_CLERK_ID=.*/DEV_IMPERSONATE_CLERK_ID=<id>/' .env.local`.
  Parent `dev_seed_parent_maya`, school `dev_seed_teacher`, tutor `dev_seed_tutor_david`, admin
  `dev_seed_admin`.
- Shots: `node scripts/dev/consistency-shots.mjs <outDir> <prefix> <path> ...` (phone and desktop,
  dark and light, console errors, sideways scroll). Before pictures:
  `prototypes/shots/consistency-2026-11-30/before/`; after: `.../after/`.
- Checks: `../../../node_modules/.bin/tsc --noEmit`, `npm run lint`, `npm run format:check`, `npm test`,
  `npm run check:sizes` (the worktree has no `node_modules`; the main checkout's are used).

## Progress

All four portals and the plain marketing mismatches are done. The final report is
`consistency-REPORT.md`.

## Checks (2026-11-30)

- `tsc --noEmit`: passes.
- `eslint .`: 0 errors (6 old warnings, none in files of this change).
- `prettier --check` on `src`, these docs and the two scripts: passes.
- `check:sizes`: passes. `tutor.module.css` is still 1,342 lines (it was 1,616; it is on the old list).
- `vitest run`: 11,667 pass, 7 fail. All 7 are in `tests/unit/calculator/bundle-check.test.ts`, which
  says "Turbopack output format is pinned to Next 16.3.8; installed unknown": this worktree has no
  `node_modules` of its own, so the test cannot read the installed Next version. Nothing in this change
  touches the calculator or the build. Run the tests from a checkout with its own `node_modules` to
  confirm.
- `cf:build`: not run (one heavy job at a time on this Mac; the brief did not ask for it).
- Every changed screen was opened on desktop and phone, dark and light, with no console errors and no
  sideways scroll (`prototypes/shots/consistency-2026-11-30/after/`). Every button, fold and link on 16
  screens was pressed by script with no error (`prototypes/shots/consistency-2026-11-30/clicks.txt`;
  the "FAILED" lines are links inside closed folds, which a press cannot reach until the fold is open).
  Admin screens were photographed on desktop dark only, after the dev server stopped twice mid-run;
  admin phone and light pictures are missing, and so are before pictures of admin Leads and Settings
  and of the tutor's student page (the first run used the wrong address).

## Left

- Look at the admin screens on a phone and in light mode.
- The founder's calls listed in the report under "Not changed, and why".
