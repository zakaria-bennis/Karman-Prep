/**
 * The states where school districts use Karman, as the globe on /sat-prep lights them (founder, 2026-12-28), beside
 * the states of doors.ts. Pointed at, one says how many districts; pressed, it opens their map on the Schools page.
 * The list itself is src/data/partners. A state new to it needs its outline once (scripts/dev/globe-districts.mjs);
 * land.test.ts says so.
 */
import { ROUTES } from "@/components/site/routes";
import { PARTNER_TOTAL, partnerStates } from "@/data/partners/partner-districts";
import { STATE_DOORS } from "./doors";

const MAP = `${ROUTES.schools}#partners`;
const states = partnerStates();

/** A state with a page of its own keeps that page. */
export const DISTRICT_DOORS = states
  .map((s) => ({
    slug: s.name.toLowerCase().replace(/ /g, "-"),
    name: s.name,
    text:
      s.districts.length === 1
        ? "1 school district uses Karman"
        : `${s.districts.length} school districts use Karman`,
    href: MAP,
  }))
  .filter((d) => !STATE_DOORS.some((o) => o.slug === d.slug));

/** The line under the list, and where it leads. */
export const DISTRICTS = {
  text: `${PARTNER_TOTAL} school districts in ${states.length} states use Karman`,
  href: MAP,
};
