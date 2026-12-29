/**
 * The states on the globe at /sat-prep, in the order its list shows them. Every state page a visitor can open comes first,
 * as a link, straight from the site's own list of them (STATES). After them the states whose pages the founder has said
 * yes to (2026-12-27) and that are not up yet: lit, with no link and no word about a page. One that opens moves up by
 * itself. A state new to both lists needs its outline once (scripts/dev/globe-bake.mjs); land.test.ts says so.
 */
import { STATES, statePath } from ".";

/** What is on a state's page, in a few words, under its name on the globe. */
const HOLDS: Record<string, string> = {
  florida: "The scores Bright Futures asks for, and what it pays",
  "south-carolina": "The scores for LIFE and Palmetto Fellows",
  "west-virginia": "The score for PROMISE, and what WVU adds",
  georgia: "The score your GPA needs at Georgia's universities",
  louisiana: "The score for each TOPS award, and what it pays",
  texas: "The score that guarantees admission, by class rank",
};
const NEXT = [
  { slug: "georgia", name: "Georgia" },
  { slug: "texas", name: "Texas" },
  { slug: "louisiana", name: "Louisiana" },
  { slug: "tennessee", name: "Tennessee" },
  { slug: "mississippi", name: "Mississippi" },
];

const open = STATES.map(({ facts: { slug, name } }) => ({
  slug,
  name,
  text: HOLDS[slug],
  href: statePath(slug),
}));
export const STATE_DOORS: readonly { slug: string; name: string; text?: string; href?: string }[] =
  [...open, ...NEXT.filter((n) => !open.some((o) => o.slug === n.slug))];
