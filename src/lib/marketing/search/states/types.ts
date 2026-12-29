// What every state page says about itself (/sat-scores/<state>). What a page is made of: article.ts.
import type { Link } from "../countries/types";

export type StateFacts = {
  slug: string;
  name: string;
  checked: string;
  sources: readonly Link[];
};
