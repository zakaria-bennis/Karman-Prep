/** The Research page's words (sections 81 to 84 of site-copy.ts, which says how to edit them). Every number in "found"
 *  was read in the study itself; the exhibits on the page are made from the same numbers
 *  (scripts/dev/museum/exhibits.py). */
import { FREE_PLAN as FREE, MARCH_PROGRAM as MP } from "./offer";
import { numberWord as w } from "./number-words";
import { copyWithFills } from "./site-copy-format";

const CLASS = MP.paidSeats;

export const RESEARCH = copyWithFills`
## 81 Research: the gallery
headline: The research behind how we teach.
text: Eight studies, and what each one changed about how we teach.
button: Get your study plan
second button: See the studies
rail: The studies
jump: Jump to a study
before: The study before
after: The next study
read: Read it as a page
walk: Walk the gallery
leave: Leave

## 82 Research: the studies
karman label: At Karman
retrieval short: Recall
retrieval name: Recall beats rereading
retrieval found: A week after studying a passage, students who had practiced recalling it remembered 56%. Students who spent the same time rereading it remembered 42%.
retrieval source: Roediger and Karpicke, Psychological Science, 2006
retrieval karman: Your student learns by answering. Every skill has its own practice set, and it adapts to how they do.
retrieval picture: Two framed landscapes, each made of a hundred wooden tiles. One goes blank and is put back from memory; the other is only looked over again. A week later tiles have turned to bare wood in both: 56 are left in the first, 42 in the second.
spacing short: Spacing
spacing name: Spaced practice beats cramming
spacing found: People who went over the same facts again three weeks later remembered 77% more, almost a year on, than people who did it all in one sitting. The longer the memory had to last, the longer the best gap.
spacing source: Cepeda and colleagues, Psychological Science, 2008
spacing karman: A question your student misses comes back days later, then again after a longer gap.
spacing picture: Two brass pendulums, each given the same three pushes. One got all three at once, and its swing is dying away. The other got one push each time it slowed down, and it still swings 77% wider.
review short: Practice tests
review name: Practice tests rate highest
review found: A review of ten common study techniques rated only two as highly useful: practice testing and practice spread out over time. Highlighting and rereading rated low.
review source: Dunlosky and colleagues, Psychological Science in the Public Interest, 2013
review karman: Timed sets and full-length practice tests carry the program. Highlighting and rereading don't appear anywhere.
review picture: Ten metal spheres on fine wires, one for each study technique. Two of brass rise to the top: practice tests and spaced practice. Three of copper stop halfway. Five of dark iron, with highlighting and rereading among them, sink to the bottom.
mixed short: Mixed practice
mixed name: Mixed practice beats one type at a time
mixed found: In 54 seventh-grade math classes, students whose practice mixed the problem types scored 61% on a surprise test a month later. Classes that practiced one type at a time scored 38%.
mixed source: Rohrer and colleagues, Journal of Educational Psychology, 2020
mixed karman: The Daily 10 mixes ten questions from the skills your student misses most.
mixed picture: Two walnut machines that sort the same shuffled discs, squares and triangles. One keeps a single opening and catches 5 of 13. The other chooses an opening for each shape and catches 8 of 13.
feedback short: Feedback
feedback name: Useful feedback beats praise
feedback found: Feedback is among the strongest influences on learning, about twice the average. Showing a student how to do better helped most. Praise did very little.
feedback source: Hattie and Timperley, Review of Educational Research, 2007
feedback karman: Our explanations show what went wrong and what to do next, with graphics and step-by-step Desmos walkthroughs.
feedback picture: Two brass pens drawing rings on paper, each ring copied from the one before. The pen that was only praised copies its own mistake until the rings are a tangle. The pen that was shown the mistake keeps them round.
tutoring short: Tutoring
tutoring name: Tutoring raises results
tutoring found: Across 89 randomized trials, students tutored one-on-one or in small groups learned more than similar students who were not tutored.
tutoring source: Nickow, Oreopoulos and Quan, American Educational Research Journal, 2024
tutoring karman: A tutor teaches live, in classes of ${w(CLASS)} or one-on-one, and corrects your student on the spot.
tutoring picture: Two climbing plants in clay pots. One has a stake that rises with it and ties it in at every step, and it stands tall. The other grew alone and has fallen over the edge of its pot.
steps short: Small steps
steps name: Small steps add up to more time
steps found: In an experiment with 9,108 volunteers, people given a small goal to meet every week or two put in 7 to 8 percent more hours than people told to do a little each week toward one big goal.
steps source: Rai and colleagues, Journal of Applied Psychology, 2023
steps karman: The Challenge is two hard questions a day. It's a small ask, so it's easy to start.
steps picture: A row of wooden dominoes, each a little taller than the last. A small brass ball taps the smallest, and they bring down a great stone at the end. The same tap on the same stone alone does nothing.
ai short: AI
ai name: AI that hands over the answer backfires
ai found: Nearly 1,000 high school students practiced math with AI. With a plain chatbot, practice scores were 48% higher, but exam scores were 17% lower than with no AI at all. With hints instead of answers, practice was 127% higher and exam scores held.
ai source: Bastani and colleagues, PNAS, 2025
ai karman: Your student answers first, and our tutors do the teaching. AI works in the background: it follows progress and plans what to practice next.
ai picture: Two stone arches. One was laid on a wooden form that carried every stone, and it falls when the form is taken away. The other was laid stone by stone along a thin brass line, and it stands when the line is gone.
read link: Read the study

## 84 Research: a week
headline: What that looks like in a week.
short: Your week
study label: The study behind it:
studies label: The studies behind it:
every day: The Challenge = Two hard questions = steps | The Daily 10 = Ten questions from the skills your student misses most = mixed, spacing
every week: Live teaching = Classes of ${w(CLASS)}, or private one-on-one = tutoring, feedback | Skill practice = Questions that adapt to how your student does = retrieval | Time trials = The same work, at the speed the SAT needs = review
along the way: Full-length practice tests = Timed and scored like the real exam = review, retrieval | The study plan = It follows your student's progress and changes with it = ai

## 83 Research: close
headline: Try it before you pay.
text: The free plan has ${FREE.questionLimit} practice questions and a full-length practice test.
button: Get your study plan
`;
