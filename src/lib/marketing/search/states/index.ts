/** The states with a page (/sat-scores/<state>). */
import { HELD_PAGES } from "@/components/site/routes";
import type { ShareCard } from "../share";
import { FLORIDA, FLORIDA_CARD, FLORIDA_PAGE } from "./florida";
import { CAROLINA, CAROLINA_CARD, CAROLINA_PAGE } from "./south-carolina";
import type { StateArticle } from "./article";
import { GEORGIA, GEORGIA_CARD } from "./georgia";
import { LOUISIANA, LOUISIANA_CARD } from "./louisiana";
import { TEXAS, TEXAS_CARD } from "./texas";
import type { StateFacts } from "./types";
import { WEST_VIRGINIA, WEST_VIRGINIA_CARD, WEST_VIRGINIA_PAGE } from "./west-virginia";

export type StateEntry = {
  facts: StateFacts;
  headline: string;
  /** What the page holds, for the file assistants read (lib/marketing/llms.ts). */
  holds: string;
  /** What its share picture says under the headline (search/share.ts). */
  card: Omit<ShareCard, "title">;
};
/** All that are built, the ones that wait for a yes too. */
export const BUILT_STATES: readonly StateEntry[] = [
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
  {
    facts: WEST_VIRGINIA,
    headline: WEST_VIRGINIA_PAGE.headline,
    holds:
      "the score for the PROMISE Scholarship and its dates for the class of 2027, what the state and WVU pay toward one year by score and GPA, and what 1080, 1200, 1230 and 1360 open at WVU and Marshall",
    card: WEST_VIRGINIA_CARD,
  },
  {
    facts: GEORGIA,
    headline: GEORGIA.headline,
    holds:
      "SAT ranges and GPAs at UGA, Georgia Tech and Georgia College, the lowest SAT score, GPA and Freshman Index at Kennesaw State, Georgia State, Augusta and Georgia Southern, how a GPA changes the score a student needs, and what the HOPE and Zell Miller scholarships ask for and pay",
    card: GEORGIA_CARD,
  },
  {
    facts: LOUISIANA,
    headline: LOUISIANA.headline,
    holds:
      "the SAT score and GPA for each TOPS award, what TOPS pays at LSU, UL Lafayette and Louisiana Tech, why the score has to come from one test day, what a score from May or June costs, and the scholarships two universities add",
    card: LOUISIANA_CARD,
  },
  {
    facts: TEXAS,
    headline: TEXAS.headline,
    holds:
      "the SAT score that guarantees admission at Texas Tech, UT San Antonio, UT Arlington and Texas State by class rank, and at Houston and North Texas at any rank, how UT Austin and Texas A&M decide, what each score pays at Texas Tech, and the score that skips the placement test",
    card: TEXAS_CARD,
  },
];
/** The ones written as an article (article.ts). */
export const ARTICLES: readonly StateArticle[] = [GEORGIA, LOUISIANA, TEXAS];
export const statePath = (slug: string) => `/sat-scores/${slug}`;
/** The line that leads on from a state (components/site/states/OtherStates.tsx). */
export const MORE_STATES = {
  states: "What a score is worth in other states:",
  colleges: "Average SAT scores at U.S. colleges",
} as const;
/** The ones a visitor can open. */
export const STATES = BUILT_STATES.filter(
  ({ facts }) => !HELD_PAGES.includes(statePath(facts.slug))
);
