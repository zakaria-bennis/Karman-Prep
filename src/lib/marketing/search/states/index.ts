/** The states with a page (/sat-scores/<state>). */
import { HELD_PAGES } from "@/components/site/routes";
import type { ShareCard } from "../share";
import { ALABAMA, ALABAMA_CARD, ALABAMA_PAGE } from "./alabama";
import { FLORIDA, FLORIDA_CARD, FLORIDA_PAGE } from "./florida";
import { CAROLINA, CAROLINA_CARD, CAROLINA_PAGE } from "./south-carolina";
import { GEORGIA, GEORGIA_CARD, GEORGIA_PAGE } from "./georgia";
import { TENNESSEE, TENNESSEE_CARD, TENNESSEE_PAGE } from "./tennessee";
import { LOUISIANA, LOUISIANA_CARD, LOUISIANA_PAGE } from "./louisiana";
import { KENTUCKY, KENTUCKY_CARD, KENTUCKY_PAGE } from "./kentucky";
import { TEXAS, TEXAS_CARD, TEXAS_PAGE } from "./texas";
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
    headline: GEORGIA_PAGE.headline,
    holds:
      "how the Freshman Index adds a GPA and an SAT score, the score needed with each GPA at Georgia State, Augusta, Kennesaw State and Georgia Southern, SAT ranges at UGA, Georgia Tech and Georgia College, and what the Zell Miller Scholarship asks for",
    card: GEORGIA_CARD,
  },
  {
    facts: TEXAS,
    headline: TEXAS_PAGE.headline,
    holds:
      "which of seven Texas public universities admit a student for sure by class rank and SAT score, the score Texas Tech, Texas State, Houston and North Texas print for each rank, what Texas Tech's merit award pays by score and GPA, and the scores that exempt a student from the TSI Assessment",
    card: TEXAS_CARD,
  },
  {
    facts: TENNESSEE,
    headline: TENNESSEE_PAGE.headline,
    holds:
      "the SAT scores that start the HOPE Scholarship, the General Assembly Merit Scholarship, guaranteed admission and the Volunteer Scholarship at UT Knoxville, and merit scholarships at Memphis, Middle Tennessee, Tennessee Tech and East Tennessee State, what each pays a year, the last day each one counts a new score, and which of them add best sections from different test days",
    card: TENNESSEE_CARD,
  },
  {
    facts: LOUISIANA,
    headline: LOUISIANA_PAGE.headline,
    holds:
      "the SAT score Louisiana's student aid office prints for each of the five TOPS awards and the core GPA each asks for, the last SAT that counts in full for the class of 2027 and what a later score costs, what the same score pays at Louisiana Tech and UL Lafayette, and LSU's SAT range",
    card: LOUISIANA_CARD,
  },
  {
    facts: KENTUCKY,
    headline: KENTUCKY_PAGE.headline,
    holds:
      "the SAT score that counts as each ACT point in Kentucky's KEES scholarship, what each one adds to a year of college, which of an SAT and an ACT score the state uses, what grades add, the scores UK, EKU and WKU pay more for, and the scores that count as ready for credit classes",
    card: KENTUCKY_CARD,
  },
  {
    facts: ALABAMA,
    headline: ALABAMA_PAGE.headline,
    holds:
      "the scholarship the University of Alabama, UAB, Auburn and UAH each print for Alabama residents by SAT score and GPA, which of them read one test day and which read the superscore, the points to each next award, and the dates each one still takes a new score",
    card: ALABAMA_CARD,
  },
];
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
