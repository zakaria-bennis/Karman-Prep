// How each skill is taught at Karman, by its ID (src/lib/skills/ids72.ts), as the founder names it in the
// statuses he writes to parents ("In Percentages, setting a starting value of 100 ..."): the skill, then
// the method in one phrase. A status names the method, never a question's number or its passage. Written from his way of teaching
// (2026-12-22): the calculator first wherever it helps, a checklist wherever there is one. The tutor
// reads the draft before it goes, and changes a phrase that isn't how this session went.
export const METHODS: Readonly<Record<string, string>> = {
  "rw-main-idea":
    "using the first sentence and the contrast that follows it, then choosing the answer that covers the whole passage",
  "rw-key-details": "going back to the exact line in the passage before looking at the choices",
  "rw-evidence-from-a-text":
    "breaking the claim into pieces so that the quotation has to support every piece",
  "rw-evidence-from-research":
    "putting the claim into plain words first, then asking which finding would make it more likely",
  "rw-reading-tables":
    "reading the title and the labels first, then checking each choice against the figures before finishing the sentence",
  "rw-reading-graphs":
    "putting the claim into plain words first, then looking for the figures that show exactly that",
  "rw-inferring-from-findings":
    "taking short notes on dense passages and choosing the conclusion that goes no further than the facts",
  "rw-completing-an-argument":
    "focusing on the last two or three sentences and choosing the reason that makes the argument complete",
  "rw-precise-word-choice":
    "using the punctuation and the wording around the blank as clues before looking at the choices",
  "rw-advanced-vocabulary":
    "using prefixes and roots to judge unfamiliar words, with a word's positive or negative tone as a fallback",
  "rw-meaning-in-context": "reading the full sentence and testing each choice in place of the word",
  "rw-text-structure": "labeling what each sentence does before reading the choices",
  "rw-main-purpose":
    "asking why the author wrote the passage and ruling out choices that only describe one detail",
  "rw-function-of-a-sentence":
    "reading the sentences just before and after the underlined portion to see what job it does",
  "rw-comparing-two-texts": "writing a short note on each text's claim and comparing the two notes",
  "rw-responding-across-texts":
    "focusing on the second text's argument and how its author would answer the first",
  "rw-notes-similarities-and-differences":
    "reading the goal first, then choosing the only answer that states the similarity or difference it asks for",
  "rw-notes-writing-for-a-goal":
    "reading the goal before the notes and choosing the answer that states the exact fact it asks for",
  "rw-notes-presenting-a-study":
    "reading the goal first and choosing the answer that says who or what is being introduced or explained",
  "rw-notes-example":
    "reading the goal first and checking that the answer gives the example or the support it asks for",
  "rw-transitions-adding-on":
    "reading the entire passage rather than only the sentences around the blank, and checking that the next sentence continues the same idea",
  "rw-transitions-contrast":
    "comparing the main idea of one sentence to the next and labeling each choice as contrasting, continuing, or cause and effect",
  "rw-transitions-cause-and-sequence":
    "checking whether the second sentence is truly a result of the first or the purpose behind it",
  "rw-transition-placement":
    "deciding which sentence the transition belongs to before placing the punctuation around it",
  "rw-sentence-boundaries":
    "using the punctuation checklist, with periods and semicolons first, then colons, then commas",
  "rw-essential-and-extra-details":
    "reading the sentence without the clause between the two commas to check that it still works",
  "rw-colons-and-dashes":
    "checking for a complete sentence before the colon or dash, and keeping the same punctuation between the items of a list",
  "rw-unneeded-punctuation":
    "taking the punctuation out and asking whether anything needs to be separated there",
  "rw-subject-verb-agreement":
    "skipping the clauses between the subject and the verb and checking the two side by side",
  "rw-verb-forms": "checking whether the sentence already has a main verb before choosing a form",
  "rw-verb-tense": "using the time words and the other verbs in the passage to set the tense",
  "rw-pronoun-agreement": "finding the exact noun the pronoun replaces and matching it in number",
  "rw-plurals-and-possessives":
    "asking whether anything is owned, then whether the owner is singular or plural",
  "rw-modifier-placement":
    "turning the opening phrase into a question that the start of the correct answer must answer",
  "m-solving-linear-equations":
    "entering the equation in Desmos as a regression to find the unknown, then solving it by hand to confirm",
  "m-number-of-solutions":
    "comparing the coefficients and the constants on both sides to tell one solution, none, and infinitely many apart",
  "m-equations-from-words":
    "naming the unknown first and turning each phrase into a piece of the equation",
  "m-linear-functions":
    "putting the given value into the function and entering it in Desmos to check the result",
  "m-meaning-linear":
    "matching the slope to the change for each unit and the constant to the starting amount",
  "m-slope-and-rate-of-change":
    "finding the change between two points and dividing it by the change in the input",
  "m-writing-lines":
    "running a linear regression on two points in Desmos to find the equation of the line",
  "m-graphs-of-lines": "graphing the line in Desmos and reading off its intercepts",
  "m-parallel-and-perpendicular-lines":
    "keeping the slope for a parallel line, and flipping the sign and the fraction for a perpendicular one",
  "m-solving-systems": "graphing both equations in Desmos to read off the intersection",
  "m-systems-in-context":
    "writing one equation for the count and one for the total, then solving both in Desmos",
  "m-inequalities-from-words":
    'turning "at least" and "at most" into the right inequality sign and rounding the answer in the direction the story allows',
  "m-linear-inequalities":
    "graphing the inequality in Desmos and plotting points to check which values satisfy it",
  "m-rearranging-formulas":
    "undoing one operation at a time, on both sides, until the variable stands alone",
  "m-expanding-and-factoring":
    "using Desmos regression to match two forms of an expression and find the unknown constant",
  "m-exponents-and-radicals":
    "rewriting each root as a fractional exponent, then testing a value of x in Desmos to confirm that the two forms match",
  "m-radical-and-rational-equations":
    "graphing both sides to see where they meet and checking for solutions that don't work in the original equation",
  "m-absolute-value":
    "writing one equation for the positive case and one for the negative case, then checking both on the graph",
  "m-solving-quadratics":
    "graphing to find the solutions and using the sum of the solutions when the question asks for it",
  "m-how-many-quadratic":
    "using the discriminant to count the solutions and to find the constant that gives exactly one",
  "m-graphs-of-quadratics":
    "reading the vertex and the intercepts off the graph in Desmos and matching them to the form that shows them",
  "m-nonlinear-systems":
    "graphing both equations, with a Desmos slider or the discriminant when the question asks for exactly one solution",
  "m-exponential-functions":
    "seeing that a base below 1 shows decay, and writing an increase of 12 percent as a multiplier of 1.12",
  "m-exponential-values":
    "putting zero in for the exponent to find the starting value and checking the other points on the graph",
  "m-polynomials":
    "connecting each factor to a zero and checking whether the graph crosses or touches the axis there",
  "m-meaning-nonlinear":
    "asking what each number would change in the situation, such as the starting amount, the growth, or the highest point",
  "m-functions-and-transformations":
    "working from the inside out and entering the function once in Desmos to check each value",
  "m-function-graphs":
    "reading a value straight off the graph and shifting it in Desmos to see which way each change moves it",
  "m-ratios-and-proportions":
    "setting two ratios equal with matching units on the top and the bottom",
  "m-units-and-conversions":
    "writing each conversion as a fraction so that the units cancel, and squaring it for square units",
  "m-percentages": "setting a starting value of 100 and writing each change as a multiplier",
  "m-mean-median-and-spread":
    "finding the mean and the median of a data set directly in Desmos and comparing how far the values sit from the center",
  "m-reading-data-displays":
    "reading the axes first, then turning the display back into a list of values",
  "m-scatterplots":
    "using the line of best fit to predict a value and comparing it with the actual point",
  "m-probability":
    "ruling out the rows and columns that don't count and answering as a fraction of what is left",
  "m-samples-and-margin-of-error":
    "adding and subtracting the margin of error to find the range, and checking which population the study can speak for",
  "m-area-and-perimeter":
    "writing every side in terms of one unknown and solving for it before finding the area",
  "m-scaling-shapes": "squaring the scale factor for an area and cubing it for a volume",
  "m-volume-and-surface-area":
    "storing each volume as a constant in Desmos, and adding up every face for surface area",
  "m-lines-and-angles":
    "marking every angle that is known, then using the angles that add to 180 on a line or inside a triangle",
  "m-triangles": "setting up the side ratios of similar triangles in matching order",
  "m-right-triangles":
    "recognizing the two special right triangles, even when the problem does not name them",
  "m-trigonometric-ratios":
    "treating trig values as ratios of sides, and using that the sine of one acute angle equals the cosine of the other",
  "m-circles":
    "setting the part of the circle over the whole equal to the angle over 360, and using pi radians for 180 degrees",
  "m-circle-equations":
    "reading the center and the radius from the equation, and completing the square when it is expanded",
};
