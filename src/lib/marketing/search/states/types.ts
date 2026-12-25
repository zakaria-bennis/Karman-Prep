// What a state page is made of (/sat-scores/<state>; founder, 2026-12-25: "make sure that they are really
// unique to each state"). Each state has its own scene (lib/states) and its own page; what they share is how a
// score is measured against the state's own scholarships and universities. Every number was read on the state's
// or the university's own page on the day in `checked`; the research is in docs/search/states/.
import type { Link } from "../countries/types";

/** The graduating classes a page speaks to. */
export type ClassOf = 2027 | 2028;

/** A scholarship the state gives by SAT score. */
export type Award = {
  name: string;
  /** The score it asks of each class. */
  needs: Readonly<Record<ClassOf, number>>;
  /** What it pays, as the end of a sentence: "all of your tuition at a public university in Florida". */
  pays: string;
  /** The same as one figure, once the sentence before has said what it is of: "100%". */
  share: string;
};

/** The middle half of the students a university admitted: a quarter scored below `from`, a quarter above `to`. */
export type Admits = {
  name: string;
  /** Its logo in public/site/schools, with a night version beside it. Without one its name is set in type. */
  logo?: string;
  /** The logo's own shape, width over height, so the space for it is there before it loads. */
  shape?: number;
  from: number;
  to: number;
  url: string;
};

export type StateFacts = {
  slug: string;
  name: string;
  checked: string;
  sources: readonly Link[];
};

/** A state that pays by score alone, once the grades are there. */
export type PaysByScore = StateFacts & {
  /** Lowest score first. */
  awards: readonly Award[];
  /** Highest range first. */
  colleges: readonly Admits[];
};
