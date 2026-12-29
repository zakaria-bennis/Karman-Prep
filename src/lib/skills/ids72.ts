// The skills Karman teaches (founder, 2026-12-25), the ONE list: the question bank, the generator, the exams, the
// lessons and every portal read it. How many there are is always SKILLS72.length, never a number in code or copy.
// Never change an ID once written: questions, lessons and student history point at it. A name may change, so an ID
// can say an older name ("rw-reading-graphs"); students only ever see an ID in a link. A skill that ends goes into
// ENDED_SKILLS below, so what a student did under it still counts.

export type Section72 = "Reading and Writing" | "Math";

export interface Skill72 {
  id: string;
  section: Section72;
  domain: string;
  name: string;
  /** What the skill tests, in one line. */
  tests: string;
}

export const SKILLS72: readonly Skill72[] = [
  {
    id: "rw-main-idea",
    section: "Reading and Writing",
    domain: "Information and Ideas",
    name: "Central ideas",
    tests: "The central point of a short passage.",
  },
  {
    id: "rw-key-details",
    section: "Reading and Writing",
    domain: "Information and Ideas",
    name: "Supporting details",
    tests: "What the text states directly, and what it suggests about someone or something.",
  },
  {
    id: "rw-evidence-from-a-text",
    section: "Reading and Writing",
    domain: "Information and Ideas",
    name: "Textual evidence: quotations",
    tests: "The quotation that best supports a claim.",
  },
  {
    id: "rw-evidence-from-research",
    section: "Reading and Writing",
    domain: "Information and Ideas",
    name: "Textual evidence: research",
    tests: "The finding that supports, weakens or explains a hypothesis.",
  },
  {
    id: "rw-reading-tables",
    section: "Reading and Writing",
    domain: "Information and Ideas",
    name: "Quantitative evidence: completing a statement",
    tests: "The figures from a table or graph that finish a sentence correctly.",
  },
  {
    id: "rw-reading-graphs",
    section: "Reading and Writing",
    domain: "Information and Ideas",
    name: "Quantitative evidence: supporting a claim",
    tests: "The figures from a table or graph that back up a claim.",
  },
  {
    id: "rw-inferring-from-findings",
    section: "Reading and Writing",
    domain: "Information and Ideas",
    name: "Inferences: conclusions",
    tests: "What must be true, given the facts in the text.",
  },
  {
    id: "rw-completing-an-argument",
    section: "Reading and Writing",
    domain: "Information and Ideas",
    name: "Inferences: reasoning",
    tests: "The reason that completes an argument.",
  },
  {
    id: "rw-precise-word-choice",
    section: "Reading and Writing",
    domain: "Craft and Structure",
    name: "Words in context: precise word",
    tests: "The familiar word that fits the sentence's exact meaning.",
  },
  {
    id: "rw-advanced-vocabulary",
    section: "Reading and Writing",
    domain: "Craft and Structure",
    name: "Words in context: advanced vocabulary",
    tests: "Less common words, chosen by meaning.",
  },
  {
    id: "rw-meaning-in-context",
    section: "Reading and Writing",
    domain: "Craft and Structure",
    name: "Words in context: contextual vocabulary",
    tests: "What a word in the text means as it is used there.",
  },
  {
    id: "rw-text-structure",
    section: "Reading and Writing",
    domain: "Craft and Structure",
    name: "Text structure",
    tests: "How a passage is organized from start to finish.",
  },
  {
    id: "rw-main-purpose",
    section: "Reading and Writing",
    domain: "Craft and Structure",
    name: "Purpose of a text",
    tests: "Why the author wrote the text.",
  },
  {
    id: "rw-function-of-a-sentence",
    section: "Reading and Writing",
    domain: "Craft and Structure",
    name: "Function of a sentence",
    tests: "What one underlined sentence does in the passage.",
  },
  {
    id: "rw-comparing-two-texts",
    section: "Reading and Writing",
    domain: "Craft and Structure",
    name: "Cross-text connections: comparing",
    tests: "Where two authors agree and where they differ.",
  },
  {
    id: "rw-responding-across-texts",
    section: "Reading and Writing",
    domain: "Craft and Structure",
    name: "Cross-text connections: responding",
    tests: "How one author would answer the other's claim.",
  },
  {
    id: "rw-notes-similarities-and-differences",
    section: "Reading and Writing",
    domain: "Expression of Ideas",
    name: "Rhetorical synthesis: similarities and differences",
    tests: "Using notes to show how two things are alike or different.",
  },
  {
    id: "rw-notes-writing-for-a-goal",
    section: "Reading and Writing",
    domain: "Expression of Ideas",
    name: "Rhetorical synthesis: key facts",
    tests: "Using notes to state where, when, what or how many.",
  },
  {
    id: "rw-notes-presenting-a-study",
    section: "Reading and Writing",
    domain: "Expression of Ideas",
    name: "Rhetorical synthesis: introductions and explanations",
    tests: "Using notes to introduce or explain a person, a work or a study.",
  },
  {
    id: "rw-notes-example",
    section: "Reading and Writing",
    domain: "Expression of Ideas",
    name: "Rhetorical synthesis: examples and claims",
    tests: "Using notes to give an example, or to make or support a claim.",
  },
  {
    id: "rw-transitions-adding-on",
    section: "Reading and Writing",
    domain: "Expression of Ideas",
    name: "Transitions: continuing",
    tests: "Words that add, emphasize, restate or show an order in time.",
  },
  {
    id: "rw-transitions-contrast",
    section: "Reading and Writing",
    domain: "Expression of Ideas",
    name: "Transitions: contrast",
    tests: "Words that turn against, concede or replace a point.",
  },
  {
    id: "rw-transitions-cause-and-sequence",
    section: "Reading and Writing",
    domain: "Expression of Ideas",
    name: "Transitions: cause and effect",
    tests: "Words that show a result or a purpose.",
  },
  {
    id: "rw-transition-placement",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Transition placement",
    tests: "Where the punctuation around a transition goes.",
  },
  {
    id: "rw-sentence-boundaries",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Boundaries: sentences",
    tests: "Fragments, run-ons, and whether a sentence is a question.",
  },
  {
    id: "rw-essential-and-extra-details",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Nonessential elements",
    tests: "Commas around added information, names, titles and openings.",
  },
  {
    id: "rw-colons-and-dashes",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Colons, dashes, and lists",
    tests: "Introducing an explanation or a list, and the marks between items.",
  },
  {
    id: "rw-unneeded-punctuation",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Unnecessary punctuation",
    tests: "Marks that split a sentence where nothing belongs.",
  },
  {
    id: "rw-subject-verb-agreement",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Subject-verb agreement",
    tests: "Matching the verb to its real subject.",
  },
  {
    id: "rw-verb-forms",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Verb forms",
    tests: "The verb form that makes a full sentence.",
  },
  {
    id: "rw-verb-tense",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Verb tense",
    tests: "The tense the timeline of the sentence needs.",
  },
  {
    id: "rw-pronoun-agreement",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Pronoun-antecedent agreement",
    tests: "Matching a pronoun to the noun it stands for.",
  },
  {
    id: "rw-plurals-and-possessives",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Plurals, possessives, and contractions",
    tests: "Apostrophes, and pairs such as its and it's.",
  },
  {
    id: "rw-modifier-placement",
    section: "Reading and Writing",
    domain: "Standard English Conventions",
    name: "Dangling modifiers",
    tests: "Whether an opening phrase describes the noun right after the comma.",
  },
  {
    id: "m-solving-linear-equations",
    section: "Math",
    domain: "Algebra",
    name: "Linear equations in one variable",
    tests: "Finding x, or the value of an expression.",
  },
  {
    id: "m-number-of-solutions",
    section: "Math",
    domain: "Algebra",
    name: "Number of solutions: linear",
    tests: "When a linear equation or system has none, one or infinitely many.",
  },
  {
    id: "m-equations-from-words",
    section: "Math",
    domain: "Algebra",
    name: "Equation word problems",
    tests: "Writing an equation for a situation.",
  },
  {
    id: "m-linear-functions",
    section: "Math",
    domain: "Algebra",
    name: "Linear functions",
    tests: "Evaluating a linear function.",
  },
  {
    id: "m-meaning-linear",
    section: "Math",
    domain: "Algebra",
    name: "Interpreting linear models",
    tests: "What a number means in a linear model.",
  },
  {
    id: "m-slope-and-rate-of-change",
    section: "Math",
    domain: "Algebra",
    name: "Slope and rate of change",
    tests: "Finding a slope or a rate of change.",
  },
  {
    id: "m-writing-lines",
    section: "Math",
    domain: "Algebra",
    name: "Writing linear equations",
    tests: "The equation of a line from two points, a table or a slope.",
  },
  {
    id: "m-graphs-of-lines",
    section: "Math",
    domain: "Algebra",
    name: "Graphs of linear equations",
    tests: "Intercepts, matching graphs and shifts.",
  },
  {
    id: "m-parallel-and-perpendicular-lines",
    section: "Math",
    domain: "Algebra",
    name: "Parallel and perpendicular lines",
    tests: "How the slopes of two lines relate.",
  },
  {
    id: "m-solving-systems",
    section: "Math",
    domain: "Algebra",
    name: "Systems of linear equations",
    tests: "Two equations, by substitution, elimination or a graph.",
  },
  {
    id: "m-systems-in-context",
    section: "Math",
    domain: "Algebra",
    name: "Systems of linear equations word problems",
    tests: "Writing and solving two equations for a situation.",
  },
  {
    id: "m-inequalities-from-words",
    section: "Math",
    domain: "Algebra",
    name: "Inequality word problems",
    tests: "At least, at most, and the greatest or least possible number.",
  },
  {
    id: "m-linear-inequalities",
    section: "Math",
    domain: "Algebra",
    name: "Inequalities and their graphs",
    tests: "Solutions, tables and shaded regions.",
  },
  {
    id: "m-rearranging-formulas",
    section: "Math",
    domain: "Advanced Math",
    name: "Rearranging formulas",
    tests: "Solving a formula for one of its variables.",
  },
  {
    id: "m-expanding-and-factoring",
    section: "Math",
    domain: "Advanced Math",
    name: "Factoring and expanding expressions",
    tests: "Rewriting polynomial expressions.",
  },
  {
    id: "m-exponents-and-radicals",
    section: "Math",
    domain: "Advanced Math",
    name: "Radicals, exponents, and rational expressions",
    tests: "Rewriting powers, roots and fractions with variables.",
  },
  {
    id: "m-radical-and-rational-equations",
    section: "Math",
    domain: "Advanced Math",
    name: "Radical and rational equations",
    tests: "Solving them, and spotting false solutions.",
  },
  {
    id: "m-absolute-value",
    section: "Math",
    domain: "Advanced Math",
    name: "Absolute value",
    tests: "Equations and functions with an absolute value.",
  },
  {
    id: "m-solving-quadratics",
    section: "Math",
    domain: "Advanced Math",
    name: "Solving quadratic equations",
    tests: "Factoring, the formula, and sums of solutions.",
  },
  {
    id: "m-how-many-quadratic",
    section: "Math",
    domain: "Advanced Math",
    name: "Number of solutions: quadratic",
    tests: "The discriminant, and curves that touch at one point.",
  },
  {
    id: "m-graphs-of-quadratics",
    section: "Math",
    domain: "Advanced Math",
    name: "Quadratic graphs",
    tests: "The vertex, the zeros and writing the equation.",
  },
  {
    id: "m-nonlinear-systems",
    section: "Math",
    domain: "Advanced Math",
    name: "Linear and quadratic systems",
    tests: "Where a line meets a curve.",
  },
  {
    id: "m-exponential-functions",
    section: "Math",
    domain: "Advanced Math",
    name: "Exponential functions: writing the model",
    tests: "Growth and decay, also in another unit of time.",
  },
  {
    id: "m-exponential-values",
    section: "Math",
    domain: "Advanced Math",
    name: "Exponential functions: values and graphs",
    tests: "Values, starting points and graphs.",
  },
  {
    id: "m-polynomials",
    section: "Math",
    domain: "Advanced Math",
    name: "Zeros and factors of polynomials",
    tests: "Zeros and factors above degree 2.",
  },
  {
    id: "m-meaning-nonlinear",
    section: "Math",
    domain: "Advanced Math",
    name: "Interpreting nonlinear models",
    tests: "What a number means in a quadratic or exponential model.",
  },
  {
    id: "m-functions-and-transformations",
    section: "Math",
    domain: "Advanced Math",
    name: "Function rules",
    tests: "Putting a number or another function into a rule.",
  },
  {
    id: "m-function-graphs",
    section: "Math",
    domain: "Advanced Math",
    name: "Function graphs and shifts",
    tests: "Reading the graph of a function, and shifting it.",
  },
  {
    id: "m-ratios-and-proportions",
    section: "Math",
    domain: "Problem-Solving and Data Analysis",
    name: "Ratios, rates, and proportions",
    tests: "Ratios, rates and scaling.",
  },
  {
    id: "m-units-and-conversions",
    section: "Math",
    domain: "Problem-Solving and Data Analysis",
    name: "Unit conversion",
    tests: "Changing units, including square and cubic units and density.",
  },
  {
    id: "m-percentages",
    section: "Math",
    domain: "Problem-Solving and Data Analysis",
    name: "Percentages",
    tests: "Percent of, percent change and linked percents.",
  },
  {
    id: "m-mean-median-and-spread",
    section: "Math",
    domain: "Problem-Solving and Data Analysis",
    name: "Center and spread of data",
    tests: "Mean, median, range, standard deviation, and what changes them.",
  },
  {
    id: "m-reading-data-displays",
    section: "Math",
    domain: "Problem-Solving and Data Analysis",
    name: "Data representations",
    tests: "Tables, bar graphs, dot plots and box plots.",
  },
  {
    id: "m-scatterplots",
    section: "Math",
    domain: "Problem-Solving and Data Analysis",
    name: "Scatterplots",
    tests: "Lines and curves of best fit, and predicting from them.",
  },
  {
    id: "m-probability",
    section: "Math",
    domain: "Problem-Solving and Data Analysis",
    name: "Probability",
    tests: "The chance of an event, also within one group.",
  },
  {
    id: "m-samples-and-margin-of-error",
    section: "Math",
    domain: "Problem-Solving and Data Analysis",
    name: "Samples, studies, and margin of error",
    tests: "Estimates, margins of error, and what a study can claim.",
  },
  {
    id: "m-area-and-perimeter",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Area and perimeter",
    tests: "Flat shapes, including composite ones.",
  },
  {
    id: "m-scaling-shapes",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Scaling shapes",
    tests: "What happens to an area or a volume when the sides grow.",
  },
  {
    id: "m-volume-and-surface-area",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Volume and surface area",
    tests: "Prisms, cylinders, cones and spheres.",
  },
  {
    id: "m-lines-and-angles",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Lines and angles",
    tests: "Angles at lines and inside triangles.",
  },
  {
    id: "m-triangles",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Similar and congruent triangles",
    tests: "Matching sides and angles.",
  },
  {
    id: "m-right-triangles",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Right triangles",
    tests: "The Pythagorean theorem and special right triangles.",
  },
  {
    id: "m-trigonometric-ratios",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Right triangle trigonometry",
    tests: "Sine, cosine and tangent, and how they relate.",
  },
  {
    id: "m-circles",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Circles and radians",
    tests: "Arcs, tangents, sectors and radians.",
  },
  {
    id: "m-circle-equations",
    section: "Math",
    domain: "Geometry and Trigonometry",
    name: "Circle equations",
    tests: "The equation of a circle in the plane.",
  },
];

/** Skills that have ended, each with the skill that carries on for it: old links, finished sets, saved homework and
 *  levels still name them. */
export const ENDED_SKILLS: Readonly<Record<string, string>> = {
  "m-radians": "m-circles",
  "m-rational-expressions": "m-exponents-and-radicals",
  "m-studies-and-experiments": "m-samples-and-margin-of-error",
  "rw-linking-clauses": "rw-essential-and-extra-details",
  "rw-lists-and-series": "rw-colons-and-dashes",
};

/** The skills the list gained when it went from 72 to 79 (2026-12-25), each cut out of older ones: a student may have
 *  met its questions under those before it had a name (play/server/first-tries.ts). */
export const NEW_IN_79: readonly string[] = [
  "rw-notes-example",
  "rw-transition-placement",
  "m-meaning-linear",
  "m-writing-lines",
  "m-inequalities-from-words",
  "m-rearranging-formulas",
  "m-absolute-value",
  "m-how-many-quadratic",
  "m-exponential-values",
  "m-meaning-nonlinear",
  "m-function-graphs",
  "m-scaling-shapes",
];

const BY_ID = new Map(SKILLS72.map((s) => [s.id, s]));

/** The ID in use today: an ended skill's ID becomes the one that carries on for it, any other stays as it is. Use it
 *  wherever two saved IDs are compared, or an ID is saved again. */
export function currentSkillId(id: string): string {
  return Object.hasOwn(ENDED_SKILLS, id) ? ENDED_SKILLS[id] : id;
}

/** The ended skills one skill carries on for, by ID. */
export const endedInto = (id: string): string[] =>
  Object.keys(ENDED_SKILLS).filter((old) => ENDED_SKILLS[old] === id);

/** The skill with this ID (an ended ID finds the skill that carries on for it), or undefined. */
export function skill72(id: string): Skill72 | undefined {
  return BY_ID.get(currentSkillId(id));
}

/** True for a skill's ID, an ended one included. */
export function isSkill72Id(id: string): boolean {
  return BY_ID.has(currentSkillId(id));
}

/** The skills of one section, in the Library's order. */
export function skills72In(section: Section72): Skill72[] {
  return SKILLS72.filter((s) => s.section === section);
}
