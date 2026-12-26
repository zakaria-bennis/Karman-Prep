// The Library's 72 skills, settled by the founder on 2026-11-15. First written as a proposal (founder, 2026-11-15: "differentiate 72 skills ... not too
// granular ... each skill is truly testing maybe 1, 2, or a maximum of 3 unique things"). 34 in Reading
// and Writing, 38 in Math, in the SAT's own eight domains.
// The Library is built on this list. The list the question bank is still tagged with is
// src/data/curriculum/approved-skill-taxonomy.json (39 skills); it is not changed here, and no question
// has been retagged. Each skill says what it tests, so the founder can check the cut.

import { IN_PROGRESS, LEVEL_NAMES, STANDINGS, TOP_LEVEL, type Standing } from "@/lib/play/mastery";

/** A skill's level is the metal of its card: Not started, Bronze, Silver, Gold, Platinum. */
export const LEVELS = LEVEL_NAMES;
/** Platinum's place in LEVELS, and every level from it down: the order a ring, a band and a key are read in. */
export const TOP = TOP_LEVEL;
export const TOP_DOWN = LEVELS.map((_, i) => TOP - i);
export const SECTIONS = ["Reading and Writing", "Math"] as const;
export type Section = (typeof SECTIONS)[number];

export interface Skill extends Standing {
  name: string;
  tests: string;
  /** How many questions the Library holds for this skill. A stand-in until the bank is tagged to the 72. */
  questions: number;
}
export interface Domain {
  name: string;
  skills: Skill[];
}

type Raw = Record<Section, [domain: string, skills: [name: string, tests: string][]][]>;

const RAW: Raw = {
  "Reading and Writing": [
    [
      "Information and Ideas",
      [
        ["Central ideas", "The central point of a short passage."],
        ["Supporting details", "What the text states directly."],
        ["Textual evidence: quotations", "The quotation that best supports a claim."],
        ["Textual evidence: research", "The finding that supports or weakens a hypothesis."],
        ["Quantitative evidence: tables", "Using figures from a table to complete a claim."],
        [
          "Quantitative evidence: graphs",
          "Using a bar, line or scatter graph to complete a claim.",
        ],
        [
          "Inferences: completing an argument",
          "The conclusion that logically follows from the text.",
        ],
        ["Inferences: research findings", "What a study's result implies, and what it does not."],
      ],
    ],
    [
      "Craft and Structure",
      [
        [
          "Words in context: precise word",
          "The everyday word that fits the sentence's exact meaning.",
        ],
        ["Words in context: advanced vocabulary", "Less common words, chosen by meaning."],
        [
          "Words in context: meaning of a word",
          "What a familiar word means as it is used here, and its tone.",
        ],
        ["Text structure", "How a passage is organized from start to finish."],
        ["Purpose of a text", "Why the author wrote the text."],
        ["Function of a sentence", "What one underlined sentence does in the passage."],
        ["Cross-text connections: comparing", "Where two authors agree and where they differ."],
        ["Cross-text connections: responding", "How one author would answer the other's claim."],
      ],
    ],
    [
      "Expression of Ideas",
      [
        [
          "Rhetorical synthesis: similarities and differences",
          "Using notes to state how two things compare.",
        ],
        [
          "Rhetorical synthesis: presenting a study",
          "Using notes to introduce research and its findings.",
        ],
        [
          "Rhetorical synthesis: meeting a goal",
          "Choosing the facts that fit a stated aim and audience.",
        ],
        ["Transitions: addition", "Words that continue or add to an idea."],
        ["Transitions: contrast", "Words that turn against or concede a point."],
        ["Transitions: cause and sequence", "Words that show a result or an order in time."],
      ],
    ],
    [
      "Standard English Conventions",
      [
        ["Boundaries: sentences", "Fragments, run-ons, and joining two full sentences."],
        ["Linking clauses", "Joining a main clause to a dependent one."],
        ["Nonessential elements", "Commas around added information, names and titles."],
        ["Colons and dashes", "Introducing an explanation or a list."],
        ["Items in a series", "Commas and semicolons between items."],
        ["Unnecessary punctuation", "Marks that split a sentence where nothing belongs."],
        ["Subject-verb agreement", "Matching the verb to its real subject."],
        ["Pronoun-antecedent agreement", "Matching a pronoun to the noun it stands for."],
        ["Verb forms", "A full verb against an -ing or to- form."],
        ["Verb tense", "The tense the timeline of the sentence needs."],
        ["Subject-modifier placement", "Putting a describing phrase next to what it describes."],
        ["Plurals and possessives", "Plural, possessive and contraction forms."],
      ],
    ],
  ],
  Math: [
    [
      "Algebra",
      [
        ["Linear equations in one variable", "One variable, including fractions and brackets."],
        [
          "Number of solutions to a linear equation",
          "When a linear equation has none, one or infinitely many.",
        ],
        ["Linear equation word problems", "Writing a linear equation for a situation."],
        ["Slope and rate of change", "Finding slope and saying what it means."],
        ["Graphs of linear equations", "Intercepts and the forms of a line's equation."],
        ["Parallel and perpendicular lines", "How the slopes of two lines relate."],
        ["Linear functions", "Evaluating f(x) and reading it in context."],
        ["Systems of linear equations", "Two equations, by substitution or elimination."],
        [
          "Systems of linear equations word problems",
          "Word problems, and systems with no or many solutions.",
        ],
        ["Linear inequalities", "Solving them and reading their graphs."],
      ],
    ],
    [
      "Advanced Math",
      [
        ["Factoring and expanding expressions", "Rewriting polynomial expressions."],
        [
          "Operations with rational expressions",
          "Simplifying, adding and dividing fractions with variables.",
        ],
        ["Radicals and rational exponents", "The exponent rules, roots and fractional powers."],
        [
          "Solving quadratic equations",
          "Factoring, the formula, and how many solutions there are.",
        ],
        ["Quadratic graphs", "Vertex, intercepts and the three forms."],
        ["Exponential functions", "Growth, decay and what each number means."],
        ["Radical and rational equations", "Solving them, and spotting false solutions."],
        ["Linear and quadratic systems", "Where a line meets a parabola or circle."],
        ["Polynomial functions and graphs", "Zeros, factors and the shape of the graph."],
        ["Functions and transformations", "Notation, composition and shifting a graph."],
      ],
    ],
    [
      "Problem-Solving and Data Analysis",
      [
        ["Ratios, rates, and proportions", "Ratios, rates and scaling."],
        ["Unit conversion", "Changing units, including speed and density."],
        ["Percentages", "Percent of, percent change and repeated change."],
        ["Center and spread of data", "Center, range and standard deviation."],
        ["Data representations", "Histograms, box plots and dot plots."],
        ["Scatterplots", "Lines of best fit and predicting from them."],
        ["Probability", "Simple and conditional, from two-way tables."],
        ["Samples and margin of error", "What a sample can say about a population."],
        ["Evaluating statistical claims", "When a result can be generalized or show a cause."],
      ],
    ],
    [
      "Geometry and Trigonometry",
      [
        ["Area and perimeter", "Flat shapes, including composite ones."],
        ["Volume and surface area", "Prisms, cylinders, cones and spheres."],
        ["Lines and angles", "Angle relationships with parallel lines."],
        ["Triangles", "Angle sums, similar and congruent triangles."],
        ["Right triangles", "The Pythagorean theorem and special right triangles."],
        ["Right triangle trigonometry", "Sine, cosine and tangent, and how they relate."],
        ["Circle theorems", "Arcs, sectors and angles in a circle."],
        ["Circle equations", "The equation of a circle in the plane."],
        ["Radians", "Radians, degrees and the unit circle."],
      ],
    ],
  ],
};

/** A stand-in level for each skill, the same on every load, for the design page with no student. */
const standIn = (d: number, s: number) =>
  [3, 2, 4, 1, 0, 2, 3, 1, 2, 0, 3, 1][(d * 5 + s * 3) % 12];

/** Every place a skill can stand, the best first, each with the level its card shows: Not started and In progress are
 *  both the gray card, and the small mark of In progress is partly filled. */
export const PLACES = STANDINGS.map((name, i) => ({
  name,
  at: i,
  level: Math.max(0, i - 1),
  tried: name === IN_PROGRESS,
})).reverse();

/** A student's own level and question count for each of the 72, by name. */
export type SkillFacts = Readonly<Record<string, Standing & { questions: number }>>;

/** The 72 in their domains, with the student's levels when given, otherwise the stand-ins. */
export function buildSkills(facts?: SkillFacts): Record<Section, Domain[]> {
  return Object.fromEntries(
    SECTIONS.map((section, k) => [
      section,
      RAW[section].map(([name, skills], d) => ({
        name,
        skills: skills.map(([skill, tests], s) => ({
          name: skill,
          tests,
          level: facts ? (facts[skill]?.level ?? 0) : standIn(d + k * 4, s),
          tried: facts?.[skill]?.tried ?? false,
          atRisk: facts?.[skill]?.atRisk ?? false,
          questions: facts
            ? (facts[skill]?.questions ?? 0)
            : 96 + ((d * 37 + s * 53 + k * 11) % 58),
        })),
      })),
    ])
  ) as Record<Section, Domain[]>;
}

/** The stand-ins: the design page's made-up student. A signed-in student's come from useSkills. */
export const SKILLS = buildSkills();
