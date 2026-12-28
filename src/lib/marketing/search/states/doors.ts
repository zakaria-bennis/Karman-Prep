/**
 * The states on the globe at /sat-prep, in the order its list shows them. The ones a visitor can open come first. The
 * others are the states whose pages the founder has said yes to (2026-12-27): lit, with no link and no word about a page
 * until it is up. A page that opens becomes a link here by itself.
 */
import { STATES, statePath } from ".";

/** What is on a state's page, in a few words. */
const HOLDS: Record<string, string> = {
  florida: "The scores Bright Futures asks for, and what it pays",
  "south-carolina": "The scores for LIFE and Palmetto Fellows",
  "west-virginia": "The score for PROMISE, and what WVU adds",
  georgia: "The score your GPA needs at Georgia's universities",
};
const NAMES = {
  florida: "Florida",
  "south-carolina": "South Carolina",
  "west-virginia": "West Virginia",
  georgia: "Georgia",
  texas: "Texas",
  louisiana: "Louisiana",
  tennessee: "Tennessee",
  mississippi: "Mississippi",
} as const;

export const STATE_DOORS = Object.entries(NAMES).map(([slug, name]) => {
  const open = STATES.some((s) => s.facts.slug === slug);
  return open ? { slug, name, text: HOLDS[slug], href: statePath(slug) } : { slug, name };
});
