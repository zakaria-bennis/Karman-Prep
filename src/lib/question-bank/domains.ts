// The eight areas of the SAT and their names. Apart from taxonomy.ts, which carries every skill along: a page that only
// names an area loads this.
export const SAT_DOMAINS = [
  "algebra",
  "advanced_math",
  "geometry",
  "data_analysis",
  "info_ideas",
  "craft_structure",
  "expression_ideas",
  "conventions",
] as const;

export type SATDomain = (typeof SAT_DOMAINS)[number];

/** Display label for the cluster a domain belongs to.
 *  Written into `quiz_questions.topic_cluster` by the routine. */
export const CLUSTER_BY_DOMAIN: Record<SATDomain, string> = {
  algebra: "Algebra",
  advanced_math: "Advanced Math",
  geometry: "Geometry & Trigonometry",
  data_analysis: "Problem-Solving & Data Analysis",
  info_ideas: "Information & Ideas",
  craft_structure: "Craft & Structure",
  expression_ideas: "Expression of Ideas",
  conventions: "Standard English Conventions",
};

/** A question's subject as people read it. */
export const SUBJECT_LABEL: Readonly<Record<string, string>> = {
  math: "Math",
  reading: "Reading and Writing",
};
