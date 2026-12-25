/** Every state with a page (/sat-scores/<state>). */
import { FLORIDA, FLORIDA_PAGE } from "./florida";
import type { StateFacts } from "./types";

export type StateEntry = {
  facts: StateFacts;
  headline: string;
  /** What the page holds, for the file assistants read (lib/marketing/llms.ts). */
  holds: string;
};
export const STATES: readonly StateEntry[] = [
  {
    facts: FLORIDA,
    headline: FLORIDA_PAGE.headline,
    holds:
      "the Bright Futures scores for the classes of 2027 and 2028, what each scholarship pays, and the SAT ranges at seven Florida universities",
  },
];
export const statePath = (slug: string) => `/sat-scores/${slug}`;
