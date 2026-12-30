# The portals' building blocks

`Card`, `Ring` and the rest are shared by the quiz's end screens, the staff screens and Settings.
Each portal has its own shell. Everything here is server-safe.

```tsx
import { Card, SectionHeader, Row, Cta } from "@/components/portal";

<Card>
  <SectionHeader title="Homework" note="6 open" />
  <Row title="Skill practice: Transitions" href="..." right="Tonight" />
</Card>;
```

`portal.css` holds the tokens and the focus ring, `portal-content.css` the blocks (loaded by `index.ts`),
`portal-lit.css` the look, `portal-motion.css` the motion.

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
  Nunito (`--font-heading`, always at 750) is for headings and the big numbers of a panel.
- **Light and dark follow the device.** Use the shell's CSS variables (`var(--ink)`,
  `var(--mute)`, `var(--line)`, `var(--accent)`, `var(--l1)` to `var(--l4)`), not Tailwind
  `dark:` classes, which follow the site's own theme switch.
- No eyebrow labels, no numbered 01/02 lists, no score goal, one predicted score (never a range).

## Icons

Icons (`PortalIcon`): `today`, `homework`, `library`, `calendar`, `progress`, `students`,
`child`, `messages`, `money`, `settings`, `school`, `questions`, `review`, `upload`, `code`,
`shield`, `home`. They are Karman's own line icons (`icons.tsx`); add new ones there.

## Card, SectionHeader, Row, MoreLink

- `Card` groups related things. `tone="late"` warms the border for overdue work.
- `SectionHeader title note?` is the card heading, with an optional small count on the right.
- `Row title sub? right? rightTone? href? leading?` is one line in a list. Give `sub` only for a
  date, a due time or a state the person needs (design rule 51). `leading` takes a `Ring` or
  a `CardMark`. With `href` it is a link.
- `MoreLink href` is a text link with a small chevron ("See all homework").

## Cta

`<Cta href="...">Start Your Daily 10</Cta>`, or `<Cta onClick={...}>` / `type="submit"` inside a
client component. It always carries the chevron.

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
- `Banner` is a strip across the top of a page.

## Motion

`portal-motion.css`, all CSS (founder, 2026-11-12: motion first, every motion carrying meaning). When a
page opens, its cards arrive in a short cascade on a spring; rings fill from empty to their value and
settle; the level ring sweeps round; skill squares pop in one after another; numbers count up (`Num`).
The real number stays in the page, so screen readers and reduced motion get it at once. Under the
device's reduced motion or Settings > Reduce motion (`data-kp-still`), everything shows finished.
