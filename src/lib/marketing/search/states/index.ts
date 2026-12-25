/** Every state with a page (/sat-scores/<state>). */
import type { ShareCard } from "../share";
import { FLORIDA, FLORIDA_CARD, FLORIDA_PAGE } from "./florida";
import { CAROLINA, CAROLINA_CARD, CAROLINA_PAGE } from "./south-carolina";
import type { StateFacts } from "./types";

export type StateEntry = {
  facts: StateFacts;
  headline: string;
  /** What the page holds, for the file assistants read (lib/marketing/llms.ts). */
  holds: string;
  /** What its share picture says under the headline (search/share.ts). */
  card: Omit<ShareCard, "title">;
};
export const STATES: readonly StateEntry[] = [
  {
    facts: FLORIDA,
    headline: FLORIDA_PAGE.headline,
    holds:
      "the Bright Futures scores for the classes of 2027 and 2028, what each scholarship pays, and the SAT ranges at seven Florida universities",
    card: FLORIDA_CARD,
  },
  {
    facts: CAROLINA,
    headline: CAROLINA_PAGE.headline,
    holds:
      "the scores for the LIFE and Palmetto Fellows scholarships, what each pays over four years by score, GPA and class rank, the last test dates that count for the class of 2027, and SAT ranges at three South Carolina universities",
    card: CAROLINA_CARD,
  },
];
export const statePath = (slug: string) => `/sat-scores/${slug}`;
