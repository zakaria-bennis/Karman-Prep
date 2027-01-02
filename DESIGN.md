# Karman Prep: the UI standard

This is the one standard every screen is fixed against: the portals, the quiz and exams, and the public
site. It is taken from what the founder approved page by page in the student portal (Library, Homework,
Progress, Mistake Log, Chat, Schedule). Nothing here is invented. Where the code has several versions of
one thing, this page names the one to use and lists the others as **to be replaced**.

Founder rules that sit above this page are in `CLAUDE.md` and `PRODUCT.md`. The ones that shape every
rule below: flat glass with no colored edge, outline or glow on a card; headings of one or two words;
smooth bars; a calm button ("in line with all the normal buttons", 2026-12-05); dark stays dark; phone
first; cards never jump.

Paths: `P/` is `src/app/dashboard/student/_portal/`, `K/` is `src/components/portal-kit/`, `Q/` is
`src/components/learn/quiz-shell/`.

## 1. Where the tokens live

| Tokens                                                                    | File                                | Scope                  |
| ------------------------------------------------------------------------- | ----------------------------------- | ---------------------- |
| Motion (`--out`, `--bounce`, `--t-*`) and the focus ring (`--ring-*`)     | `src/app/tokens.css`, `:root`       | everywhere             |
| Ink, glass, lens, frost, lift, `--pad`, `--cell`                          | `P/shell.module.css`, `.shell`      | every portal           |
| The three greens, `--go`, `--on-go`, `--sq-edge`, `--r-piece`, `--r-lens` | `P/library.module.css`, `.library`  | a page under `kitRoot` |
| Good, warm, bad, track, soft                                              | `K/kit.module.css`, `.kit`          | a page under `kitRoot` |
| The three level blues                                                     | `src/app/level-colors.css`, `:root` | everywhere             |
| Springs for sliding pieces                                                | `P/shellMotion.ts`                  | scripts                |

A portal page puts `kitRoot` (from `K/kit.tsx`) on its root. Dark values follow
`html[data-kp-mode="dark"]`; the shell also sets `data-mode="dark"` on its own root.

`src/app/tokens.css` is loaded for every page from `src/app/layout.tsx`, right under `globals.css`.

**Never edit `src/app/globals.css` or `src/lib/themes/palettes.ts`: the calculator's TH-2 test pins them to
commit 08c8c76.** A new shared token goes in `src/app/tokens.css`.

## 2. Color

| Role                       | Token              | Light                 | Dark                  |
| -------------------------- | ------------------ | --------------------- | --------------------- |
| Text                       | `--ink`            | `#1d1a22`             | `#f6f1e7`             |
| Quiet text                 | `--soft`           | ink at 90%            | ink at 90%            |
| The action color (the 10)  | `--go` / `--on-go` | `#e88e1a` / `#24160a` | `#f9b548` / `#24160a` |
| Level: Bronze              | `--level-bronze`   | `#dcebff`             | the same              |
| Level: Silver              | `--level-silver`   | `#9cc3ff`             | the same              |
| Level: Gold                | `--level-gold`     | `#5f9dff`             | the same              |
| Level: Platinum            | `--level-platinum` | `#1457e0`             | the same              |
| Light green                | `--p1`             | `#86d0ac`             | `#9be0c0`             |
| Green                      | `--p2`             | `#38a47b`             | `#45b48a`             |
| Deep green                 | `--p3`             | `#0a5a43`             | `#0e6f53`             |
| Good                       | `--up`             | `--p3`                | `--p1`                |
| Warm (due, needs you)      | `--warm`           | `#b8620c`             | `#ffb054`             |
| Bad (late, missed, delete) | `--down`           | `#c0392b`             | `#ff8d7e`             |
| An empty bar or ring       | `--track`          | ink at 10%            | ink at 10%            |
| Hover wash                 | `--hover`          | white at 13%          | white at 6%           |

The action color is the yellow of Karman's logo, one for the website and every portal (founder, 2026-12-17;
`src/app/brand-buttons.css`). Only a screen's one main action wears it, and it is never the color of words.
Color carries meaning through a pill, a mark or a bar's own fill, never through a tinted card.

**To be replaced:** seven reds in use (`#c8372d`, `#d63046`, `#d8483d`, `#d83a4a`, `#e0425f`, `#f0412f`,
`#e5484d`) become `--down`, except the unread badge. The Settings green `#23a26d` (toggle, slider,
radio, check, caret) becomes `--p2`. `--soft` at 84% (Settings) and 74% (Schedule) becomes the kit's.
`--down: #c8473a` in `P/progressDetails.module.css`. The second and third copies of `--up`, `--down`,
`--rw`, `--math`.

## 3. Type

- Families: `--font-sans` (Hanken Grotesk) for everything; `--font-heading` (Nunito) for big numbers
  and the two or three large words of a hero card. Nothing else. Fredoka (`--fun`, Schedule's pay sheet)
  is **to be replaced**.
- Sizes: **13, 16, 20**. 13 for labels and second lines, 16 for body and controls, 20 for a panel
  heading. A page's own name is 16 at weight 650, in one line of glass 34 tall (`K/PageBar.tsx`; founder,
  2026-12-27: "the bar before it stood too tall").
- Weights: **500 and 600**. 700 only for the page title and a pill.
- Big numbers: Nunito 750, `tabular-nums lining-nums`, at 30 (a fact), 44 (a ring's middle) or 56 (the
  one hero number of a screen). The predicted score on Progress is 96 (76 on a phone).
- A number that changes (a timer, a score, a price that switches, a count) is `Digits`
  (`src/components/shared/Digits.tsx`), in the portals, the quiz and the site: equal digits, and the room of its
  longest value from the first moment, so nothing beside it moves. Fredoka, Fraunces, Anton and Caveat have no
  equal digits: there it takes `boxed`.
- Line height: 1.2 for headings, 1.3 for controls and rows, 1.5 for a paragraph.
- Nothing a person must read is under 13px. Nothing typed into is under 16px (smaller makes iPhone
  Safari zoom the page).
- **To be replaced:** 15px (21 uses), 14px (12), 17px (6), 12px and 11px on text that is read; weight 800;
  the three places a base size is set.

## 4. Spacing and size

- Steps: **4, 8, 12, 16, 24, 40**. 2 and 6 only inside a control (a label over its second line, an icon
  beside a word).
- `--pad` (12) is the one inset: between a panel's edge and what it holds, and between panels. A panel's
  own padding is `calc(var(--pad) + 4px)` (16); a hero panel's is `calc(var(--pad) * 2)` (24).
- `--cell` (48) is the height of a row and of an icon's box.
- An empty state is padded `40px 12px`.
- **To be replaced:** gaps of 10, 14, 18 and 20 (snap to the nearer step); `--row: 56px` in Settings.

## 5. Corners

| What                                                                                   | Radius                      |
| -------------------------------------------------------------------------------------- | --------------------------- |
| A panel of glass                                                                       | `--r-piece` (16)            |
| A row, tile, field, or lens in a panel                                                 | `--r-lens` (10)             |
| A button (founder, 2026-12-23)                                                         | 12 (14 at 52 tall and over) |
| A pill that only says something                                                        | half its height             |
| Exit, the clock, Submit and Next in a quiz, and the Calculator chip on a chosen answer | 12 (10 on the 32 tall chip) |
| The one big button that ends an activity (68 tall, `play/endParts.module.css`)         | 18                          |
| A bar                                                                                  | 4                           |
| A round icon button, an avatar                                                         | 50%                         |
| A sheet                                                                                | 24 (24 24 0 0 on a phone)   |

**To be replaced:** 18, 22 and fully round on buttons with words; `--r-lens: 16px` in the shell and
10 in the Library (two values under one name: the Library's 10 is the standard, the shell's 16 is the
menu's own and gets its own name).

## 6. Glass and cards

- A panel: `K/kit.tsx` `Panel`, or the class `glass` from the same file. Recipe: `background: var(--glass)`,
  `backdrop-filter: var(--frost)`, `box-shadow: var(--lift), inset 0 0 0 1px var(--glass-edge), inset 0 1px 0 1px var(--glass-shine)`.
- A lens (glass on glass, for the chosen item): `background: var(--lens)`,
  `box-shadow: var(--lens-shade), inset 0 0 0 1px var(--lens-edge)`.
- A tray (a sunk bar of choices): `background: var(--hover)`, `box-shadow: inset 0 0 0 1px var(--lens-edge)`.
- Flat. No colored stripe, outline, inset colored stroke, gradient fill or glow on any card, tile or
  button. The one colored stroke allowed is the 1px edge of a pill (`K/kit.tsx` `Pill`).
- A chosen pick may carry a neutral 2px ink ring inside its edge, never a colored one
  (`scheduleBook .picks`), like the day picker's ink outline.
- Cards never jump: no `translateY` or `scale` up on hover.
- **To be replaced:** colored inset strokes on `practice .tile`, `homework .work`,
  `progress .sections [aria-pressed]`, `dailyStart`, `endlessStart`; glows in `scheduleHours`,
  `scheduleBook`, `schedulePay`, `activityEnd`, `challengeResults`; the gradient "Join class" button
  (`homework .classButton`) and `homeworkChallenge .small`; the second copy of `.glass` in
  `P/practice.module.css`.

## 7. Buttons

One primary, one quiet, one danger. All three are classes in `K/kit.module.css`, used as
`kit.go`, `kit.quiet`, `kit.danger` (`import { kit } from "@/components/portal-kit/kit"`).

|               | Primary `kit.go`                                                                                             | Quiet `kit.quiet`                                                 | Danger `kit.danger`               |
| ------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | --------------------------------- |
| Use           | the one main action of a screen                                                                              | everything else that is a button                                  | delete, cancel a plan, sign out   |
| Size          | 44 tall, padding `0 20px`, corner 12                                                                         | the same                                                          | the same                          |
| Type          | 600 16px                                                                                                     | the same                                                          | the same                          |
| Fill          | `--go`, text `--on-go`                                                                                       | light: ink 6%; dark: none; both a 1px `--lens-edge`; text `--ink` | `--down`, text `#fffdf8`          |
| Hover (mouse) | brightness 1.08                                                                                              | light: ink 10%; dark: `--hover`                                   | brightness 1.08                   |
| Press         | `scale(0.96)` (none under reduced motion) and the fill darkens: `--go` 86% with ink                          | the same; fill ink 14%                                            | the same; `--down` 86% with black |
| Focus         | the focus ring (section 10)                                                                                  | the same                                                          | the same                          |
| Disabled      | opacity 0.5, no pointer                                                                                      | the same                                                          | the same                          |
| Loading       | `aria-busy="true"`: the words stay, unseen, so the button keeps its width; an 18px ring turns in their place | the same                                                          | the same                          |

- One primary per screen. A second action beside it is quiet.
- Full width on a phone when it is the screen's main action (`width: 100%`); never wider than its panel.
- A press is felt at once: the scale runs on `--t-press` with `--out`.
- A button that starts something slow sets `aria-busy` the moment it is pressed and ignores further
  presses until it is done.
- Round icon buttons are `IconButton` (`K/pieces.tsx`): 44 by 44, corner 50%, press `scale(0.92)`, with an `aria-label`.
- A segmented choice (filters, views, spans) is `Seg` (`K/Seg.tsx`): a tray, choices 44 tall with corner 10,
  and a lens that slides to the choice on the `SLIDE` spring. Arrow keys move it.
- A row that opens something is `Row` (`K/pieces.tsx`): hover `--over`, press `scale(0.985)`, a chevron that
  moves 3px on hover.

**To be replaced** (each becomes `kit.go`, `kit.quiet` or `kit.danger`):
`.schedule .go`, `.schedule .join`, `.left .plus` (48 tall), `.pay .go` and `.pay .second`
(56 and 52 tall, Fredoka), `.settings .out`, `.mistakes .primary` and `.more`,
`play/go.module.css .go` (58 tall), the quiz's raised `.primary` (`Q/quiz-shell.module.css`: gradient,
base edge, hover lift), `.homework .classButton`,
`.homework .completed`, `.modes .lockedWorkshops`, `.schedule .quiet`, `.schedule .danger`,
`.schedule .cancel`, `.results .leave`, `.card .later`. Segmented copies: `settings .seg`,
`sessions .tabs`, `book .lengths` and `chatQuestions .sorts` (solid ink when chosen), `progress .spans`
(36 tall).

## 8. Links

- A link in a sentence: `color: var(--ink)`, weight 600, underline 1.5px, offset 3px. Never color alone.
- A "more" link beside a heading: plain words and a chevron; the chevron moves 3px on hover.
- Back: the page's bar, `PageBar` (`K/PageBar.tsx`), in every portal: "Library / Math".
- A link gets the same focus ring and the same 44px touch height as a button.

## 9. Inputs

| Control      | Standard                                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| Text field   | 44 tall, padding `0 12px`, corner `--r-lens`, fill `--hover` with 1px `--lens-edge`, 16px, weight 500 |
| Placeholder  | the ink at 60%                                                                                        |
| Select       | the same as a text field                                                                              |
| Toggle       | `Toggle` in `P/settingsControls.tsx` (52 by 32, on is `--p2`)                                         |
| Segmented    | section 7                                                                                             |
| Radio, check | `Pick` in `P/settingsControls.tsx` (22px)                                                             |
| Slider       | `Slider` in `P/settingsControls.tsx` (44 tall track area, 28px thumb)                                 |
| Label        | above the field, 13/600, `--soft`                                                                     |
| Error        | `Say tone="problem"` under the field, and `aria-invalid` on the field; never color alone              |

Focus is the focus ring, on every field. Forms follow `docs/forms/form-rules.md`.

**To be replaced:** the chat composer's inset ink ring; the booking note's green ring;
Settings fields at offset 1; fields with no error state.

## 10. Focus

One ring everywhere: `outline: var(--ring-w) solid var(--ink); outline-offset: var(--ring-gap)` (2px of
ink, 2px away), on `:focus-visible` only. The shell sets it for everything inside it
(`P/shell.module.css`, `.shell :focus-visible`).

- Never `outline: none` without the ring drawn another way.
- A parent must not cut the ring off: no `overflow: hidden` or `clip-path` tight around a focusable
  child.
- On a phone the lit look keeps its 3px ring at offset 4, as approved.
- **To be replaced:** the quiz's 2px accent ring; rings clipped by `.nav .items`, `.homework .list`.

## 11. Motion

### Tokens (`src/app/tokens.css`)

| Token        | Value                             | For                                             |
| ------------ | --------------------------------- | ----------------------------------------------- |
| `--out`      | `cubic-bezier(0.16, 1, 0.3, 1)`   | anything entering, leaving or answering a press |
| `--bounce`   | `cubic-bezier(0.3, 1.6, 0.45, 1)` | a chevron's nudge, a badge popping in           |
| `--t-press`  | 160ms                             | press down and back                             |
| `--t-ui`     | 200ms                             | hover, color, a state changing                  |
| `--t-enter`  | 220ms                             | a panel, menu or message arriving               |
| `--t-exit`   | 160ms                             | the same thing leaving                          |
| `--t-figure` | 450ms                             | a bar, ring or chart drawing itself, once       |

Springs (`P/shellMotion.ts`): `SLIDE` for a lens or pager moving to a choice, `OPEN` for a sheet, menu or
rail opening, `POP` only where a press or flick carried the motion, `STILL` when motion is off. A page
that slides over uses `SLIDE_OVER`.

### Rules

- **Say why it moves.** Feedback for a press, a thing arriving or leaving, a lens moving to the choice,
  a figure drawing once. "It looks nice" on something seen every day is not a reason: remove it.
- **How often it is seen decides how much.** A keyboard action or something done a hundred times a day
  does not animate. Hover and list movement stay small. A sheet may take its time. A first run, a level
  up or an ending may celebrate.
- **Under 300ms** for everything that is not a sheet, a page slide or a figure drawing.
- **Only `transform` and `opacity`** (and `clip-path`). Never width, height, margin, padding, top or left.
  The one exception: when a row is removed from a list, its height and the gap below it close behind it
  (`homeworkMotion.ts` `finish`), so the rows below rise into place instead of jumping.
- **Never `transition: all`.** Name the properties.
- **Never `ease-in`** on the interface, and no `linear` except a spinner or a clock hand.
- **Nothing arrives from nothing.** Enter from `opacity: 0` with `translateY(6px)` or `scale(0.96)`,
  never from `scale(0)`.
- **Leaving is quicker than arriving** (`--t-exit` against `--t-enter`).
- **A press:** `scale(0.96)` on a button, `0.985` on a row, `0.92` on a round icon button, on `--t-press`.
- **Hover is for a mouse:** every hover effect sits inside `@media (hover: hover) and (pointer: fine)`.
- **Things pressed quickly use transitions or springs,** not keyframes, so they can turn around midway.
- **One entrance per panel.** Rows inside may follow 30 to 60ms apart; nothing waits on them.
- **Nothing loops forever** on a working screen. A loop is allowed on a loading state, on a hero drawing
  while it is the screen's one picture, and on hover.
- **Reduced motion:** movement stops; fades and color stay. In CSS, a
  `@media (prefers-reduced-motion: reduce)` block in every file that moves anything; in scripts,
  `useStill()` (`src/lib/painting/useStill.ts`) and the `STILL` transition. The Settings switch sets
  `data-kp-still` on `<html>`, which stops everything inside the portals.

**To be replaced:** 0.18s and 0.16s hovers in Schedule (`--t-ui`); chevrons at 0.4s; the menu's 0.7s blur-in;
`mistakeLog .log` animating its width; the page exit on `easeIn` (`P/shellMotion.ts`) and the GSAP exits on
`power2.in`; entrances from `scale(0)` (`shell .badge`); hovers outside the mouse query (`shell .row`,
`library .key`); loops that never stop (Library pips shimmer, the practice icons, `homework .classButton`, the
Homework menu icon while its page is open, Progress `shine`); the quiz's own curves (`Q/motion.ts`); the older
`--duration-*` and `--ease-*` names in `src/lib/motion.ts`. Their copies in `src/app/globals.css` stay where
they are (section 1), unused by new code.

## 12. Loading, empty, error

- **Loading a button's action:** `aria-busy` on the button (section 7). The label does not change.
- **Loading a panel:** a skeleton the size of what is coming (a `--track` block, corner `--r-lens`), with
  `role="status"` and `aria-label="Loading"`. Never a spinner in the middle of a page, never a layout
  that moves when the content lands.
- **Loading a page:** a `loading.tsx` that draws the shell and the page's own outline, for a phone, an iPad held either way
  and a window with the side menu, all measured in `K/loadingShapes.ts`. When a page's top changes, its line there
  changes too: `node scripts/dev/loading-check.mjs` opens each page beside its outline and says what would jump.
- **Empty:** `Empty` from `K/kit.tsx`: an optional drawing, a title, one line saying what will appear,
  at most one button.
- **Error in place:** `Say` from `P/settingsControls.tsx` (`tone="problem"`, `role="alert"`), beside what
  failed, saying what happened and what to do. Never a pop-up, never a toast.
- **Error for a page:** `src/app/error.tsx` and a portal's own `error.tsx`, with a quiet "Try again".
- Words already written for these states are reused; a new sentence a student reads is the founder's to
  approve.

**Owned by another session until its pull request lands** (branch `claude/bad-moments`): the code of
`src/app/error.tsx`, `src/app/not-found.tsx`, `src/app/global-error.tsx`, `src/app/(site)/not-found.tsx`,
`src/app/(site)/error.tsx`, `src/app/layout.tsx`, the play "opening" wait and its error
(`P/play/PlayLayer.tsx`, `P/play/play.module.css`), `src/lib/connection/`,
`src/components/shared/ConnectionNotice.tsx`, `OfflineReady.tsx`, `public/sw.js` and `public/offline.html`.
This section still sets the standard they meet; the sweep does not edit those files.

**To be replaced:** the two copies of the empty state (`mistakeLog .none`, `library .none`); buttons that
change their words while busy ("Saving", "Opening"); the `Orb` loader where a button's ring fits; tabs
that load with no skeleton (`P/lazyTabs.tsx`); the missing `loading.tsx` under the student portal.

## 13. Touch

- Anything pressed is at least **44 by 44**. A smaller mark grows its touch area with
  `::after { inset: min(0px, calc(50% - 22px)) }` under `@media (pointer: coarse)`.
- No tap flash: `-webkit-tap-highlight-color: transparent` on buttons and links.
- No hover left behind after a tap (section 11).
- `touch-action: manipulation` on controls that are tapped fast.
- Nothing scrolls sideways. A full-height screen uses `100dvh`, never `100vh`.
- Fixed bars clear the home line: `bottom: max(12px, env(safe-area-inset-bottom))`, and the page leaves
  room for the bar.
- **To be replaced:** Schedule `.quiet` (36), `.move`, `.cancel`, `.danger` (40), tabs (36), lengths
  (38); Progress spans (36) and calendar header (40); the shell's `back` pill (40) and `look` buttons
  (36); the recording slider (20 tall); the two different safe-area sums for the phone bar.

## 14. Public site

The marketing pages (`src/app/(site)/`, styles in `src/app/(site)/styles/`) keep their own look on the
painting; this section records it as the code has it. **The home page layout, the top bar and the
background are being redesigned (PR 413, PR 403): record, do not restyle.**

- **Accent:** the same yellow as the portals, `--brand-go-light` by day and `--brand-go-dark` at night
  (section 2).
- **Hero button, one per page, on the painting:** `.ks.lit .btn` (`painted.css`, about line 415). 70 tall,
  padding `0 32px 0 38px`, fully round, `--go` fill, cream words, 700 at `clamp(20px, 1.6vw, 23px)`.
  Founder pick 2026-11-10: it keeps its size and fill. Its light ring plays once when the page arrives and
  shows on hover and focus; it does not loop. **To be replaced:** `btn-breathe 4.6s infinite`.
- **Every other site button** follows section 7 (one primary, one quiet, one danger; 44 tall; press,
  focus, disabled and loading states). **To be replaced:** the base `.ks .btn` in `film.css` (58 tall,
  800 weight, a 0.5s spring on press), Clerk's button copy, the questionnaire's gradient button, the
  error pages' `.pill`, `.lost a`, `.lk`.
- **Card or panel heading:** `--h-card: clamp(24px, 2.3vw, 34px)` (`painted.css`, from the site sweep,
  PR 422). There is no closing-heading step: a closing heading is an `h2`.
- **Prices and figures** (`.num`) are Hanken at 600 (the site sweep, PR 420; main still has 800). The serif
  400 big numbers of section 3 are the portal's rule, not the site's.
- **Phone step for page titles:** at 480px wide and under, every subpage's `h1` is 34px with line height
  1.1 (`painted.css`, PR 422), so the longest titles stay within four lines at 390. Home keeps its own.
- **Headings as they are today:** `h1` `clamp(40px, 4.5vw, 72px)`, line height 1.2; `h2`
  `clamp(34px, 4.3vw, 64px)`, at most 18ch; lede `clamp(18px, 1.6vw, 24px)` 600; small print 16px. Body
  copy is 16px or more.
- **Top bar over the painting:** `header.hd` in `src/components/site/SitePage.tsx`, styles in `film.css`
  (`.ks .hd`). The word Karman, three links (Program, Private, Pricing), Sign in, the sign-up button and
  the menu. On a phone: Sign up, then the menu. The light and dark button stands in the bottom right corner of every page (founder,
  2026-12-29). **Being redesigned (PR 403): record, do not restyle.**
- Everything else on the site meets sections 2 to 13: focus ring, motion rules, touch targets, the
  loading, empty and error states.

## 15. On a phone

Settled for every phone screen on 2027-01-01. "Phone" is 699 wide and under in the portals, 640 and under on the
public site. Every shared piece stands on one page, with the longest words it has to carry: `/dev/phone-kit`.

**Three sizes of each thing**

- Words: 13, 16, 20. The one exception is the menu's bar: 13, then 12 under 390 wide and 11 under 360, as large
  as "Homework" can be in a fifth of it.
- Corners: 10 (a row, a field, a lens), 12 (a button, a page's name), 16 (a panel, a message), 24 (a sheet, a
  large card). A main button 52 tall or more has 14. A pill that only says something, and a round button, stay round.
- The website's main button stays fully round; the portals' buttons keep their soft corners (founder,
  2027-01-01: "Keep it round"). Same yellow, two shapes, on purpose: do not make them one.
- Heights of what is pressed: 44, 48, 52.
- Steps: 4, 8, 12, 16, 24, 40. A portal's panels stand 12 from the screen's side, words at least 16.

**The pieces**

| Piece                  | Use                                                | On a phone                                                                                                                                                 |
| ---------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button                 | `kit.go`, `kit.quiet`, `kit.danger`                | one line of words, never two and never cut; 20 of room at its sides, 16 under 360 wide                                                                     |
| Two buttons            | `Actions` (`K/pieces.tsx`)                         | side by side and equally wide while each keeps to one line, else under each other, the main one on top                                                     |
| Round icon button      | `IconButton`                                       | 44                                                                                                                                                         |
| Row                    | `Row`                                              | 48 or taller, full width, a chevron; the only pressed thing that may have a second line                                                                    |
| Choice                 | `Seg` (`K/Seg.tsx`)                                | fills the width; with more choices than fit it slides, and its soft edge says so                                                                           |
| Sheet                  | the class `sheetPhone` and `<SheetPhone onClose/>` | from the bottom edge, corners 24; a grabber, a visible Close, a swipe down, a press outside and the phone's Back all close it; the page behind stays still |
| Page's name and back   | `PageBar`                                          | 34 tall to the eye, 44 to the finger                                                                                                                       |
| A message for a moment | `K/toast.module.css`                               | 12 above the bar, 16 from the sides, corner 16, words 16                                                                                                   |
| The menu's bar         | `P/shell.module.css`, `.nav`                       | 72 tall, 12 from the screen's edge or on the home line, five names of one word                                                                             |

**What every page does** (`src/app/phone.css`, `touch.css`, `layout.tsx`)

- It fills the screen, round the notch and the home line. What is fixed at the bottom is padded
  `max(12px, env(safe-area-inset-bottom))`.
- A field's words are 16 or more, so Safari never zooms the page. Zooming is never forbidden.
- A press shows at once, leaves no gray flash and no hover behind, and never waits for a second tap.
- Heights are `100dvh` for what follows the screen and `100svh` for a first screen, never `100vh`.
- Larger text in Safari narrows the page instead of growing the words: 390 wide at 125% is 312. Check 312, and 256
  for the smallest phone.

**Still to come to this** (sheets read on 2027-01-02; the owners of each are in the phone pull requests): 70 sizes of
words where there should be 3, 33 corners where there should be 4. New code adds none.

## 16. On an iPad, a laptop and a large screen

Settled on 2027-01-02. "Wide" is 700 and up in the portals. **Beauty, balance and the family come before every
number here** (founder, 2027-01-02: "I want it to feel really harmonized, balanced, and visually appealing").
A number below is a reason to look at a spot, never by itself a reason to change one he made on purpose.

**One family.** The first pages of the five portals, side by side, are the same page with other contents:

| What              | iPad (bar at the foot)                               | With the side menu (960 and up, and a mouse)                |
| ----------------- | ---------------------------------------------------- | ----------------------------------------------------------- |
| The page stands   | 24 from both sides                                   | 108 from the left, 24 from the right                        |
| Past 1800 of page |                                                      | in the middle of the window                                 |
| The page's name   | 16 from the top, 34 tall, corner 12, words 16 at 650 | the same                                                    |
| First card        | 70 from the top                                      | 66 from the top                                             |
| Between two cards | 12                                                   | 12                                                          |
| A card            | corner 16, `--glass`, 16 inside (24 in a hero card)  | the same                                                    |
| A card's heading  | 20 at 600                                            | the same                                                    |
| A button          | 44 tall, corner 12 (`kit.go`, `kit.quiet`)           | the same                                                    |
| The menu          | the bar: names always shown, 460 wide at most        | icons, 72 wide; open at 232 with names, on rest or on focus |

**The pieces**

- **Window** (`sheetPhone` with `sheetWide`, and `<SheetPhone onClose/>`): from 700 up it stands in the middle,
  `--sheet` wide (440 unless told), 24 inside, corner 24. Tab stays in it, Escape closes the one on top, and the
  focus goes back to what opened it (`K/useWindowKeys.ts`). The page behind does not shift.
- **Small menu** (the account menu): opens from its button, corner of the button plus its inset. Arrows go through
  it, Escape and a press elsewhere close it, and so does the keyboard going on to the page.
- **A message for a moment** (`K/toast.module.css`): the same size, words and corner on every screen, in the
  middle, above the bar or 24 from the foot.
- **Under the mouse:** one look, `--over` (a tenth of the ink), in 0.1 s. Nothing moves, grows or lifts.
- **Two cards beside each other** share their top and their bottom and hold about as much; otherwise they stay
  under each other. Calm room is part of the look: it is not a hole to fill.
- **Turned or resized,** a screen keeps what was open and where one was. Width decides the layout; the mouse
  decides only the side menu.

## 17. What a finished screen passes

1. One primary button, in the kit's shape, with hover, press, focus, disabled and loading.
2. Every control reachable by keyboard, with the ring showing and not cut off.
3. Text at 4.5 to 1 against the real pixels behind it; big numbers at 3 to 1.
4. Phone (390 wide) and desktop (1440 wide), dark and light: no sideways scroll, nothing under the bar.
5. Nothing moves when data, fonts or pictures arrive.
6. Motion passes section 11, and stops under reduced motion.
7. Loading, empty and error each drawn.
8. Worst-case content (a long name, a huge count, zero items) does not break the layout.
