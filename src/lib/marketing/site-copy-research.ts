/** The Research page's words (sections 81 to 84 of site-copy.ts, which says how to edit them). Every number in "found"
 *  was read in the study itself; the works of art on the page are made from the same numbers
 *  (scripts/dev/gallery/pieces.py). */
import { FREE_PLAN as FREE, MARCH_PROGRAM as MP } from "./offer";
import { w } from "./number-words";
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

## 82 Research: the studies
karman label: At Karman
retrieval short: Recall
retrieval name: Recall beats rereading
retrieval found: A week after studying a passage, students who had practiced recalling it remembered 56%. Students who spent the same time rereading it remembered 42%.
retrieval source: Roediger and Karpicke, Psychological Science, 2006
retrieval karman: Your student learns by answering. Every skill has its own practice set, and it adapts to how they do.
retrieval picture: Two trays of sand under a carved leaf. A rake drew perfect rings in one, and the leaf's wind has blurred them. A ball wore a deep path into the other, and the path is still there.
spacing short: Spacing
spacing name: Spaced practice beats cramming
spacing found: People who went over the same facts again three weeks later remembered 77% more, almost a year on, than people who did it all in one sitting. The longer the memory had to last, the longer the best gap.
spacing source: Cepeda and colleagues, Psychological Science, 2008
spacing karman: A question your student misses comes back days later, then again after a longer gap.
spacing picture: A wooden machine that spins two tops, each with two pushes. The red one got both at the start and has fallen over. The blue one got its second push as it slowed down, and it is still spinning.
review short: Practice tests
review name: Practice tests rate highest
review found: A review of ten common study techniques rated only two as highly useful: practice testing and practice spread out over time. Highlighting and rereading rated low.
review source: Dunlosky and colleagues, Psychological Science in the Public Interest, 2013
review karman: Timed sets and full-length practice tests carry the program. Highlighting and rereading don't appear anywhere.
review picture: Ten books on three shelves. Practice tests and spaced practice stand on the top shelf, three more on the middle one, and five on the lowest.
mixed short: Mixed practice
mixed name: Mixed practice beats one type at a time
mixed found: In 54 seventh-grade math classes, students whose practice mixed the problem types scored 61% on a surprise test a month later. Classes that practiced one type at a time scored 38%.
mixed source: Rohrer and colleagues, Journal of Educational Psychology, 2020
mixed karman: The Daily 10 mixes ten questions from the skills your student misses most.
mixed picture: Two carved crows with the same three keys and the same row of eight locks. The one that practiced mixed problems chose a key for each lock, opened all eight and flew off. The other used one key for everything, opened two and gave up.
feedback short: Feedback
feedback name: Useful feedback beats praise
feedback found: Feedback is among the strongest influences on learning, about twice the average. Showing a student how to do better helped most. Praise did very little.
feedback source: Hattie and Timperley, Review of Educational Research, 2007
feedback karman: Our explanations show what went wrong and what to do next, with graphics and step-by-step Desmos walkthroughs.
feedback picture: Thirteen brass pipes, one for each kind of feedback. Praise is the shortest, at 0.14. Cues are the tallest, at 1.10.
tutoring short: Tutoring
tutoring name: Tutoring raises results
tutoring found: Across 89 randomized trials, students tutored one-on-one or in small groups learned more than similar students who were not tutored.
tutoring source: Nickow, Oreopoulos and Quan, American Educational Research Journal, 2024
tutoring karman: A tutor teaches live, in classes of ${w(CLASS)} or one-on-one, and corrects your student on the spot.
tutoring picture: Two wooden hills, one behind the other. The hill of tutored students stands farther along.
steps short: Small steps
steps name: Small steps add up to more time
steps found: In an experiment with 9,108 volunteers, people given a small goal to meet every week or two put in 7 to 8 percent more hours than people told to do a little each week toward one big goal.
steps source: Rai and colleagues, Journal of Applied Psychology, 2023
steps karman: The Challenge is two hard questions a day. It's a small ask, so it's easy to start.
steps picture: Two carved tortoises on the same long road, with a lettuce at the end of each. Bronze reeds bow to one with a leaf every few steps, and it has arrived. The other could see only the lettuce, and has stopped not far from the start.
ai short: AI
ai name: AI that hands over the answer backfires
ai found: Nearly 1,000 high school students practiced math with AI. With a plain chatbot, practice scores were 48% higher, but exam scores were 17% lower than with no AI at all. With hints instead of answers, practice was 127% higher and exam scores held.
ai source: Bastani and colleagues, PNAS, 2025
ai karman: Your student answers first, and our tutors do the teaching. AI works in the background: it follows progress and plans what to practice next.
ai picture: Three carved hands that practiced drawing circles on slates. One worked alone, one was held by a machine, and one was shown dots to join. Then each drew one last circle alone. The first and the third are round. The one the machine had held is crooked and does not close.
read link: Read the study

## 84 Research: a week
headline: What that looks like in a week.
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
