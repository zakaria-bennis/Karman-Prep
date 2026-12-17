# Portal consistency: what differs (2026-11-30)

The student portal (`src/app/dashboard/student/_portal/`) is the approved design. This page lists its
figures, then every place the parent, school, tutor and admin portals drew their own version, and what
differs. The fix for each is in the last column. State of the work: `consistency-STATE.md`.

## 1. The student portal's figures (the standard)

All values are from the student CSS. Tokens live on `.shell` (`shell.module.css`) and on the page class
`.library` (`library.module.css`).

| Piece                  | Where                                              | Look                                                                                                         |
| ---------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Level names            | `skills72.ts` `LEVELS`                             | Not started, Learning, Understanding, Proficient                                                             |
| Level colors           | `library.module.css`                               | light `#86d0ac` `#38a47b` `#0a5a43`; dark `#9be0c0` `#45b48a` `#0e6f53`; not started is an outlined empty     |
| Level band             | `Library.tsx` `Band`                               | 12px tall, corner 4px, hairline edge, one band cut by level, grows from the left                             |
| Pips                   | `Library.tsx` `Pips`                               | three 18 by 7 bars, corner 3px, glow and shimmer on the filled ones                                          |
| Level ring             | `Library.tsx` `ringOf`                             | 148px, 16px thick, number 28/600 in the middle, sweeps in over 1.6s                                          |
| Plain bar              | `progress.module.css` (first 100 questions)        | 12px tall, corner 4px, hairline edge, fill level-two green                                                   |
| Right and missed band  | `progressDetails.module.css`                       | 10px, corner 4px, green `#5dbb3f` on red `#f4553f`                                                           |
| One-value ring         | `Homework.tsx` day ring                            | drawn circle, stroke 10, round ends, soft glow, 0.7s                                                         |
| Bars by day            | `ProgressDetails.tsx` `Bars`                       | 104px tall, corners 6 6 3 3, light green, tallest dark green, rise 0.45s                                     |
| Line graph             | `ProgressGraph.tsx` `Graph`                        | 3px line, soft area, dashed goal, draws in 0.8s                                                              |
| Sparkline              | `ProgressActivity.tsx` `Spark`                     | 104 by 36                                                                                                    |
| Big number             | `progress.module.css`, `progressDetails.module.css`| serif (Young Serif) 30px for a fact, 96px for the score; label sans 13/500                                   |
| Pill                   | `schedule.module.css` skill tags                   | 5px 11px, fully round, 22% tint of its color, 13/700                                                         |
| Glass panel            | `library.module.css` `.glass`                      | corner 16px, padding 12px, frosted, no colored edge                                                          |
| Panel heading          | `library.module.css` `h2`                          | sans 20/600                                                                                                  |
| Row                    | `library.module.css`                               | 48 to 64px tall, corner 10px, hover wash, chevron                                                            |
| Empty state            | `mistakeLog.module.css`                            | centered, 40px 12px padding, one line, 13/500                                                                |
| Good and bad           | `progress.module.css`                              | up `#0a5a43` (dark `#9be0c0`), down `#c0392b` (dark `#ff8d7e`)                                               |
| Warm (due, late)       | `skill.module.css`                                 | `#b8620c` (dark `#ffb054`)                                                                                   |
| Number formats         | `progressStats.ts`, `progressData.ts`              | "62%", "1,240", "1h 5m", "Nov 5", minus sign "−", "3 of 5"                                                   |
| Motion                 | `shellMotion.ts`, `--out`                          | springs SLIDE, POP, OPEN; curve `cubic-bezier(0.16, 1, 0.3, 1)`; everything still under reduced motion       |

## 2. Mismatches by portal

### Parent (`src/app/dashboard/parent/_portal/`)

| Piece               | Theirs                                                                       | Differs in                                   | Fix                              |
| ------------------- | ---------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------- |
| `Bar` (Day)         | 10px, fully round, own track and fill                                        | height, corner, color, no reduced motion     | shared `Meter`                   |
| `ScoreRoad`         | 12px, fully round, own green                                                 | corner, color                                | shared `Meter` with a goal mark  |
| `WeekStrip`         | seven on or off pillars, same height whatever the minutes                    | segmented, says nothing about time           | shared `DayBars` with real minutes |
| `SkillRing`         | own drawn ring, 128px, arcs by level, serif number                           | size, thickness, number font, key squares    | shared `LevelRing`               |
| Level colors        | own copy `--lv1..3`; dark level three is `#1d8a68`                           | wrong dark green                             | shared tokens                    |
| Level names on Day  | five-level names (New, Conquered)                                            | names                                        | the four names                   |
| Hours               | own squares with a green glow, hard-coded colors                             | glow, colors                                 | one bar: used, booked, left      |
| Big numbers         | serif at 24, 26, 40, 52, 54 and 72px                                         | six sizes                                    | shared `Stat` (30) and one hero size |
| Panel heading       | 16/600                                                                       | size                                         | 20/600                           |
| Status words        | "Getting started" on Home, "Just starting" in the data                       | two words for one state                      | one word                         |
| Counts on Day       | "7/10"                                                                       | slash                                        | "7 of 10"                        |
| Good, warn, bad     | `#056440`, `#774c00`, `#a3150f`                                              | own colors                                   | shared tones                     |
| Dead code           | `.mark` styles, the `tint` prop of `Piece`                                   | unused                                       | delete                           |

### School (`src/app/school/_portal/`)

| Piece             | Theirs                                                                    | Differs in                           | Fix                            |
| ----------------- | ------------------------------------------------------------------------- | ------------------------------------ | ------------------------------ |
| `Bar`             | 8px, fully round                                                          | height, corner                       | shared `Meter`                 |
| `BigRing`         | 180px, stroke 12, traffic-light colors `#2f9e6f` `#e3a21a` `#e5484d`      | size, stroke, colors, number 56      | shared `Ring`                  |
| `YearRing`        | 148px, number 40                                                          | size                                 | shared `Ring`                  |
| `Chart` bars      | 200px tall, corners 8 8 4 4, every bar one green                          | height, corner, colors               | shared `DayBars`               |
| Domain bars       | 10px, fully round, Reading blue `#4f7fc4`, Math green `#2f9e6f`           | height, corner, colors               | shared `Meter`                 |
| Skill cells       | 30px squares in seven shades                                              | a scale nobody else uses             | shared level squares, four levels |
| Student squares   | 14px, corner 4px                                                          | size (tutor draws 18px)              | shared level squares           |
| Status pill       | own dot and tint, `#2f9e6f` `#e3a21a` `#e5484d`                           | colors                               | shared `Pill`                  |
| Big numbers       | serif 44; the report uses another serif at 32                             | size, font                           | shared `Stat`                  |
| Glass             | own copy of the glass, padding 21 or 24                                   | duplicate                            | the student's glass            |
| Main button       | cobalt pill with a colored shadow                                         | shape, shadow                        | shared button                  |
| Percent           | "72 %" in the student sheet                                               | space before the sign                | "72%"                          |
| "Never"           | "Never"; tutor says "Not yet"; admin shows a dash                         | three words                          | "Not yet"                      |
| Edge              | `--sq-edge` at 0.55                                                       | student uses 0.6                     | shared tokens                  |

### Tutor (`src/app/tutor/_portal/`)

| Piece            | Theirs                                                              | Differs in                              | Fix                          |
| ---------------- | ------------------------------------------------------------------- | --------------------------------------- | ---------------------------- |
| `.meter`         | 12px, corner 6, outlined track, accent (gold at night)              | corner, outline, color                  | shared `Meter`               |
| `.gauge`         | 10px, fully round, accent, pink and blue for sections, no motion    | height, corner, color, motion           | shared `Meter`               |
| `.dots`          | up to eight small squares, one per answer                           | segmented                               | one right-and-missed band    |
| Pay `.bars`      | 120px, accent                                                       | height, colors                          | shared `DayBars`             |
| `.squares`       | 18px, corner 5                                                      | size (school draws 14 and 30)           | shared level squares         |
| Level names      | typed out twice (`StudentPage.tsx`, `AssignSheet.tsx`)              | duplicate                               | import `LEVELS`              |
| Big numbers      | sans 700 at 28 and 40                                               | font, size                              | shared `Stat` (serif)        |
| Tags             | 24px tall, corner 12, 12/600                                        | shape, size                             | shared `Pill`                |
| Panel heading    | 17/600                                                              | size                                    | 20/600                       |
| Change           | "-12" with a hyphen                                                 | minus sign                              | "−12"                        |
| Duration         | "In 2 h 10 min"                                                     | format                                  | "In 2h 10m"                  |
| Status words     | "Gone quiet"                                                        | parent "Quiet week", school "Quiet"     | "Quiet"                      |
| Main button      | accent with a colored shadow                                        | shadow                                  | shared button                |

### Admin (`src/app/admin/_portal/`)

| Piece          | Theirs                                                          | Differs in                    | Fix                    |
| -------------- | --------------------------------------------------------------- | ----------------------------- | ---------------------- |
| `Band`         | 10px, corner 5, accent                                          | height, corner, color         | shared `Meter`         |
| `BarChart`     | drawn, 180px, accent                                            | height, corner, colors        | shared `DayBars`       |
| `LineChart`    | 2.5px accent line, no motion, 11px labels                       | weight, color, motion         | restyled to the student graph's line, area and draw |
| `Figure`       | sans 650 at 34, whole tile tinted by tone                       | font, size, tinted tile       | shared `Stat`          |
| `Chip`         | 24px tall, corner 12                                            | shape                         | shared `Pill`          |
| `Pane` tones   | whole card tinted with a gradient                               | loud; reads as a colored card | no card tint; the pill and number carry the tone |
| `Empty`        | one hill drawing                                                | fine                          | shared `Empty`         |
| Main button    | accent with a colored glow                                      | glow                          | shared button          |
| Null           | a dash                                                          | others write a word           | kept in tables (a dash is right in a table cell) |
| Two more bars  | Jobs and Review progress, inline                                | own bars                      | shared `Meter`         |

## 3. Across all four

- Panel headings: 16, 20, 17 and 20px. One: 20/600.
- Big numbers: three fonts and nine sizes. One: serif, 30 for a fact, one larger hero size.
- Bars: 8, 10 and 12px; corners 4, 5, 6 and fully round; four fill colors. One: 12px, corner 4, green.
- Good, warn, bad: four different sets. One set, the student's.
- Skill squares: 14, 18 and 30px, and a seven-step scale in school. One size, four levels.
- Segmented figures (the rule is smooth bars): parent WeekStrip and Hours, tutor answer dots.
- Glows and colored shadows: parent hour squares, the main buttons of school, tutor and admin.
- Whole-card tints: admin panes and figures, tutor facts.

## 4. Marketing site pictures of the portal

| Where                                                         | Shows                                                                            | Against the real portal                                                                 | Action                          |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------- |
| `src/components/site/program/PortalDeck.tsx` (SAT Program)    | a bar per skill with a level word; gradient fill; fully round                    | names match; the bar length means nothing and the real portal shows pips for a skill    | pips in place of the bars (plain mismatch) |
| same, Score card                                              | a track with a knob                                                              | the parent portal shows a plain bar from start to target                                | bar squared to 12px, corner 4   |
| same, Time card                                               | seven day bars                                                                   | matches the new parent "This week" bars                                                 | none                            |
| `src/components/site/audience/` (For tutors)                  | "3/10" seats; a ring per student                                                 | real roster shows pills; counts read "3 of 10"                                          | slash to "of"; rings listed, not redrawn |
| `src/components/site/audience/` (Schools)                     | cobalt squares, a ring per student, "22/28 done"                                 | real squares are the level greens                                                       | squares to the level greens; slash to "of" |
| `src/components/site/home/WayArt.tsx`                         | a ladder of five rungs                                                           | the portal shows four levels                                                            | listed for the founder (a drawing, not a plain mismatch) |
| `src/components/site/PortalShot.tsx`                          | imported nowhere                                                                 | dead code                                                                               | listed, not touched             |

The old atmosphere level names (Troposphere and so on) appear nowhere in `src`.
