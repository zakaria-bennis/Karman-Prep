// How each of the 72 skills is taught at Karman, as the founder names it in the statuses he writes to parents
// ("In Percentages, setting a starting value of 100 ..."): the skill, then the method in one phrase. A
// status names the method, never a question's number or its passage. Written from his way of teaching
// (2026-12-22): the calculator first wherever it helps, a checklist wherever there is one. The tutor
// reads the draft before it goes, and changes a phrase that isn't how this session went.
export const METHODS: Readonly<Record<string, string>> = {
  "Central ideas":
    "using the first sentence and the contrast that follows it, then choosing the answer that covers the whole passage",
  "Supporting details": "going back to the exact line in the passage before looking at the choices",
  "Textual evidence: quotations":
    "breaking the claim into pieces so that the quotation has to support every piece",
  "Textual evidence: research":
    "putting the claim into plain words first, then asking which finding would make it more likely",
  "Quantitative evidence: tables":
    "reading the title first, spotting outliers, and matching each part of an answer choice to the table",
  "Quantitative evidence: graphs":
    "reading the title and the axis labels first, then checking each part of an answer choice against the graph",
  "Inferences: completing an argument":
    "focusing on the last two or three sentences of the passage, especially when the final one starts with a transition",
  "Inferences: research findings":
    "taking short notes on dense science passages and choosing the conclusion that goes no further than the results",
  "Words in context: precise word":
    "using the punctuation and the wording around the blank as clues before looking at the choices",
  "Words in context: advanced vocabulary":
    "using prefixes and roots to judge unfamiliar words, with a word's positive or negative tone as a fallback",
  "Words in context: meaning of a word":
    "reading the full sentence and testing each choice in place of the word",
  "Text structure": "labeling what each sentence does before reading the choices",
  "Purpose of a text":
    "asking why the author wrote the passage and ruling out choices that only describe one detail",
  "Function of a sentence":
    "reading the sentences just before and after the underlined portion to see what job it does",
  "Cross-text connections: comparing":
    "writing a short note on each text's claim and comparing the two notes",
  "Cross-text connections: responding":
    "focusing on the second text's argument and how its author would answer the first",
  "Rhetorical synthesis: similarities and differences":
    "reading the goal first, then choosing the only answer that states the similarity or difference it asks for",
  "Rhetorical synthesis: presenting a study":
    "reading the goal first and checking that the answer says what was studied and what was found",
  "Rhetorical synthesis: meeting a goal":
    "reading the goal before the notes and ruling out choices that are true but don't meet it",
  "Transitions: addition":
    "reading the entire passage rather than only the sentences around the blank, and choosing an addition only when the next sentence continues the same idea",
  "Transitions: contrast":
    "comparing the main idea of one sentence to the next and labeling each choice as contrasting, continuing, or cause and effect",
  "Transitions: cause and sequence":
    "checking whether the second sentence is a result of the first or simply comes after it",
  "Boundaries: sentences":
    "using the punctuation checklist, with periods and semicolons first, then colons, then commas",
  "Linking clauses":
    "checking whether each side can stand alone before choosing a comma, a semicolon, or a connecting word",
  "Nonessential elements":
    "reading the sentence without the clause between the two commas to check that it still works",
  "Colons and dashes":
    "checking for a complete sentence before the colon or dash and an explanation or a list after it",
  "Items in a series":
    "keeping every item in the same form and using semicolons when the items have commas of their own",
  "Unnecessary punctuation":
    "taking the punctuation out and asking whether anything needs to be separated there",
  "Subject-verb agreement":
    "skipping the clauses between the subject and the verb and checking the two side by side",
  "Pronoun-antecedent agreement":
    "finding the exact noun the pronoun replaces and matching it in number",
  "Verb forms": "checking whether the sentence already has a main verb before choosing a form",
  "Verb tense": "using the time words and the other verbs in the passage to set the tense",
  "Subject-modifier placement":
    "turning the opening phrase into a question that the start of the correct answer must answer",
  "Plurals and possessives":
    "asking whether anything is owned, then whether the owner is singular or plural",
  "Linear equations in one variable":
    "entering the equation in Desmos as a regression to find the unknown, then solving it by hand to confirm",
  "Number of solutions to a linear equation":
    "comparing the coefficients and the constants on both sides to tell one solution, none, and infinitely many apart",
  "Linear equation word problems":
    "naming the unknown first and turning each phrase into a piece of the equation",
  "Slope and rate of change":
    "finding the change between two points and saying what it means in the units of the problem",
  "Graphs of linear equations":
    "running a linear regression on two points in Desmos to read off the slope and the intercepts",
  "Parallel and perpendicular lines":
    "keeping the slope for a parallel line, and flipping the sign and the fraction for a perpendicular one",
  "Linear functions":
    "choosing an input value in long word problems and testing the answer choices with it",
  "Systems of linear equations":
    "graphing both equations in Desmos to read off the intersection, and comparing slopes when there is no solution",
  "Systems of linear equations word problems":
    "writing one equation for the count and one for the total, then solving both in Desmos",
  "Linear inequalities":
    "graphing the inequality in Desmos and plotting points to check which values satisfy it",
  "Factoring and expanding expressions":
    "using Desmos regression to match two forms of an expression and find the unknown constant",
  "Operations with rational expressions":
    "finding a common denominator, then testing a value of x in Desmos to confirm that the two forms match",
  "Radicals and rational exponents":
    "rewriting each root as a fractional exponent and combining the exponents that share a base",
  "Solving quadratic equations":
    "graphing to find the solutions and using the discriminant to count them",
  "Quadratic graphs":
    "reading the vertex and the intercepts off the graph in Desmos and matching them to the form that shows them",
  "Exponential functions":
    "seeing that a base below 1 shows decay, and writing an increase of 12 percent as a multiplier of 1.12",
  "Radical and rational equations":
    "graphing both sides to see where they meet and checking for solutions that don't work in the original equation",
  "Linear and quadratic systems":
    "graphing both equations, with a Desmos slider or the discriminant when the question asks for exactly one solution",
  "Polynomial functions and graphs":
    "connecting each factor to a zero and checking whether the graph crosses or touches the axis there",
  "Functions and transformations":
    "entering the function once in Desmos and shifting it to see which way each change moves the graph",
  "Ratios, rates, and proportions":
    "setting two ratios equal with matching units on the top and the bottom",
  "Unit conversion":
    "writing each conversion as a fraction so that the units cancel, and squaring it for square units",
  Percentages: "setting a starting value of 100 and writing each change as a multiplier",
  "Center and spread of data":
    "finding the mean and the median of a data set directly in Desmos and comparing how far the values sit from the center",
  "Data representations":
    "reading the axes first, then turning the display back into a list of values",
  Scatterplots:
    "using the line of best fit to predict a value and comparing it with the actual point",
  Probability:
    "ruling out the rows and columns that don't count and answering as a fraction of what is left",
  "Samples and margin of error":
    "adding and subtracting the margin of error to find the range, and checking which population the sample can speak for",
  "Evaluating statistical claims":
    "checking how the groups were chosen and assigned before accepting that one thing caused another",
  "Area and perimeter":
    "writing every side in terms of one unknown and solving for it before finding the area",
  "Volume and surface area":
    "storing each volume as a constant in Desmos, and adding up every face for surface area",
  "Lines and angles":
    "setting up a system with angles that add to 180 whenever parallel lines are cut by a transversal",
  Triangles: "setting up the side ratios of similar triangles in matching order",
  "Right triangles":
    "recognizing the two special right triangles, even when the problem does not name them",
  "Right triangle trigonometry":
    "treating trig values as ratios of sides, and using that the sine of one acute angle equals the cosine of the other",
  "Circle theorems": "setting the part of the circle over the whole equal to the angle over 360",
  "Circle equations":
    "reading the center and the radius from the equation, and completing the square when it is expanded",
  Radians: "converting with pi radians equal to 180 degrees and checking the calculator's mode",
};
