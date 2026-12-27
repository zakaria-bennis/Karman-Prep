# Painted portal shell

`PortalShell` frames one page today: the tutor plan's welcome page (`/tutors/welcome`). The
portals have their own shells now. The building blocks below (`Panel`, `Card`, `Ring` and the
rest) are still shared. The painting engine lives in `src/lib/painting/`.

```tsx
import { PortalShell, Panel, Card, SectionHeader, Row, Cta } from "@/components/portal";

<PortalShell title="Setting up your tutor plan">
  <Panel side={<Card>...</Card>}>
    <section>
      <h2 className="kp-title">Maya's week</h2>
      <Cta href="/dashboard/parent/report">Open the full report</Cta>
    </section>
    <Card>
      <SectionHeader title="Homework" note="6 open" />
      <Row title="Skill practice: Transitions" href="..." right="Tonight" />
    </Card>
  </Panel>
</PortalShell>;
```

`PortalShell` is a client component. Everything else is server-safe, so a server page can
render its content straight into the shell. The working example is `src/app/tutors/welcome/page.tsx`.

## Two looks, until the founder picks (2026-11-12)

`portal-lit.css` lays the home page's design language over the painted shell: ink on cream mist
by day and cream on night mist at night, a cobalt (day) or soft gold (night) pill for the main
button, rounded cream cards with a soft lift, Young Serif headings and Karman's logo. It is on by
default.
Add `?look=painted` to any portal address to see the approved painted look of 2026-11-08, and
`?look=lit` to come back; the browser remembers the choice. Corners in the portals' own sheets
read `var(--kp-r, 4px)`, which the lit look sets to 16px. Once he picks, delete the losing look,
the `LOOK_KEY` switch in `PortalShell.tsx` and this section.

## Rules

- **One main button per screen.** `Cta` is the only highlighted button. Every other action is a
  text link (`MoreLink`, a `Row` link, or `className="kp-link"`).
- **Progress is a ring.** Use `Ring` or `LevelRing`. The one exception is time and effort, which
  is one labelled bar per day so days compare at a glance (founder, 2026-11-08).
- **Open in place.** A card that has more to show slides open where it is instead of jumping to
  a new page, and the opened part links to the full page if one exists.
- **A skill's level is the metal of its card:** Not started, Bronze, Silver, Gold, Platinum. A line, ring or square shows it
  in four shades of blue (`src/app/level-colors.css`); the cards alone are metal. Use `CardPic` where
  the skill is known and there is room for its picture, and `CardMark` elsewhere (both in
  `src/app/dashboard/student/_portal/cards/`).
- **Numbers are Hanken Grotesk** with lining, even-width figures: wrap them in `Num`.
  Young Serif is only for the big page heading, never for numbers.
- **Square corners.** The box and cards have 4px corners.
- **Nothing moves behind text.** Anything marked `data-paint-keepout` (the heading, the box,
  the top bar) is kept clear of birds, leaves and weather.
- **Light and dark follow the device.** Use the shell's CSS variables (`var(--ink)`,
  `var(--mute)`, `var(--line)`, `var(--accent)`, `var(--l1)` to `var(--l4)`), not Tailwind
  `dark:` classes, which follow the site's own theme switch.
- No eyebrow labels, no numbered 01/02 lists, no score goal, one predicted score (never a range).

## PortalShell

| Prop      | What it does                                                                      |
| --------- | --------------------------------------------------------------------------------- |
| `title`   | The page heading, typed in. Leave it out to get a rotating greeting for the hour. |
| `name`    | First name, for the greeting.                                                     |
| `satDate` | ISO date. Adds the milestone greetings at 100, 60, 30, 14 and 7 days.             |

The top bar holds only the logo, at the website header's size and place, and a plain "Sign out"
(founder, 2026-12-17: no light and dark switch, no account menu, no rail). The page wears the mode
last chosen in the portal.

Icons (`PortalIcon`): `today`, `homework`, `library`, `calendar`, `progress`, `students`,
`child`, `messages`, `money`, `settings`, `school`, `questions`, `review`, `upload`, `code`,
`shield`, `home`. They are Karman's own line icons (`icons.tsx`); add new ones there.

## Panel

The tinted, squared box, centered, as tall as what it holds. `children` is the main
column. `side` adds a second column from 1100px wide (it stacks below on smaller screens).
`banner` spans the top. Cards inside get even 16px gaps. On the first open of a session the box waits for the
painting, then slides down.

## Card, SectionHeader, Row, MoreLink

- `Card` groups related things. `tone="late"` warms the border for overdue work.
- `SectionHeader title note?` is the card heading, with an optional small count on the right.
- `Row title sub? right? rightTone? href? leading?` is one line in a list. Give `sub` only for a
  date, a due time or a state the person needs (design rule 51). `leading` takes a `Ring` or
  a `CardMark`. With `href` it is a link.
- `MoreLink href` is a text link with a small chevron ("See all homework").

## Cta

`<Cta href="...">Start Your Daily 10</Cta>`, or `<Cta onClick={...}>` / `type="submit"` inside a
client component. It always carries the chevron: white text on the painting's accent, which is
darkened until the text passes 4.5:1.

## Ring and LevelRing

- `<Ring value={0.62} label="SAT Math: 62%"><Num>62%</Num></Ring>`, with optional `size`,
  `width` and `color`.
- `<LevelRing counts={{ 0: 5, 1: 3, 2: 8, 3: 4, 4: 2 }} />` splits a ring by skill level.

## SKILL_LEVELS

`SKILL_LEVELS` (in `skill-levels.ts`) is the one source for the level names, the run of right
answers needed (3 to Learning, 4 to Understanding, 5 to Conquered; an answer given with a hint
doesn't count) and the colors.

## Legend, Num, TutorNote, Banner

- `Legend items={[{ label, value?, color }]}` is the key under a ring or squares.
- `Num` sets a number in Hanken Grotesk; `<Num big>` is the 64px score style. A whole number counts
  up to its value when it appears: always when `big` or inside a ring, elsewhere with `count`.
- `TutorNote from="David"` is a handwritten note in Caveat, signed.
- `Banner` is a strip across the top of the box (pass it to `Panel banner`).

## Motion

`portal-motion.css`, all CSS (founder, 2026-11-12: motion first, every motion carrying meaning). When a
page opens, its cards arrive in a short cascade on a spring; rings fill from empty to their value and
settle; the level ring sweeps round; skill squares pop in one after another; numbers count up (`Num`).
The real number stays in the page, so screen readers and reduced motion get it at once. Under the
device's reduced motion or Settings > Reduce motion (`data-kp-still`), everything shows finished.

## The painting

- One of ten Karman paintings a day, by date, relit for dawn, day, sunset or night.
- On the first open of a browser session it is painted in stroke by stroke in 3.8 seconds, in
  Bob Ross's order, and the heading types along with it. Later pages show it finished. Reduced
  motion always shows it finished and still.
- Once painted, the scene comes alive (birds, glints, smoke, deer, owls, fireflies) along with
  the season's particles. A click on open painting scatters a few. It runs at about 30 frames a
  second, and after a minute with no input it rests on its last frame until the pointer moves,
  a key is pressed or the tab comes back, so a page left open does not keep the computer busy.
- The heavy work runs after the first paint, in its own code chunk, so the page is usable at
  once. The painting's hue sets `--hue`, `--hs` and `--accent`; the four level shades `--l1` to
  `--l4` are derived from them in `portal.css`.
- Detail (2026-11-08): strokes are planned from the picture at 960 pixels wide, with five
  brushes; the finest only follows edges. Big strokes carry bristle streaks, colors drift a
  little warm and cool, and a soft canvas grain goes over the finished painting. When the
  painting appears finished, the big brushes go on at once and the small ones in idle slices
  (about half a second), so no single task holds the page for long. Timing marks
  `karman-paint-scene`, `-plan`, `-draw` and `-finish` show in the browser's Performance panel.
- Development only: force the light and the painting with query strings:
  `?paint-time=dawn|day|sunset|night`, `?paint-scene=0..9`,
  `?paint-season=fall|winter|spring|summer`, `?paint-weather=clear|rain|snow|fog`,
  `?paint-in=1` (plays the opening again).
