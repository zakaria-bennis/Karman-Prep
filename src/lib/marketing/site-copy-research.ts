/** The Research page's words (sections 81 to 84 of site-copy.ts, which says how to edit them). Each study
 *  is one paragraph: what it found, what that means for a student, and the part of Karman built on it (founder,
 *  2026-12-27). Every study number was read in the study itself, and every feature in the code. The words
 *  name the idea only, never the sculpture beside them (founder, 2026-12-26). */
import { WORKS } from "@/lib/gallery/plan";
import { FREE_PLAN as FREE, MARCH_PROGRAM as MP } from "./offer";
import { NumberWord, numberWord as w } from "./number-words";
import { copyWithFills } from "./site-copy-format";

const CLASS = MP.paidSeats;
/** How many studies stand in the museum. The words for tutoring and feedback wait below for their new sculptures. */
export const STUDY_COUNT = NumberWord(WORKS.length);

export const RESEARCH = copyWithFills`
## 81 Research: the gallery
headline: The research behind how we teach
text: ${STUDY_COUNT} studies, and what each one changed about how we teach.
button: Get your study plan
way: The studies
before: The study before
after: The next study
read: Read it as a page
walk: Walk the gallery
leave: Leave

## 82 Research: the studies
retrieval short: Recall
retrieval name: Recall beats rereading
retrieval text: Students studied a passage, then either read it again or practiced recalling it. A week later, the ones who had recalled it remembered 56%, and the ones who had reread it remembered 42%. That's why you learn by answering here. Every SAT skill has its own practice set. You answer first, and only then see the explanation. Get one right and the next question is harder. Miss one and the next is easier, so the set stays close to your level.
retrieval source: Roediger and Karpicke, Psychological Science, 2006
spacing short: Spacing
spacing name: Spaced practice beats cramming
spacing text: People learned a set of facts, then went over them once more. When that review came three weeks later instead of the same day, they remembered 77% more almost a year on. A skill lasts longer when you come back to it after a break. When you miss one, your Daily 10 can bring it back the next day with a new question. Each time you get it right, the wait grows, from 3 days up to 30, so skills you learned early keep coming up until your SAT.
spacing source: Cepeda and colleagues, Psychological Science, 2008
review short: Practice tests
review name: Practice tests rate highest
review text: A review of ten common study techniques rated only two as highly useful: practice testing and practice spread out over time. Highlighting and rereading rated low. That's one reason you take full-length practice tests here, with the real SAT's timing and a second module that gets harder or easier depending on your first. Afterward you see your score and the skills that cost you the most points, so you know what to practice next. Between tests, time trials train your pace.
review source: Dunlosky and colleagues, Psychological Science in the Public Interest, 2013
mixed short: Mixed practice
mixed name: Mixed practice beats one type at a time
mixed text: In 54 seventh-grade math classes, students whose practice mixed the problem types scored 61% on a surprise test a month later. Classes that practiced mostly one type at a time scored 38%. When types are mixed, you have to work out which method each question needs, and the SAT asks that of you too. Your Daily 10 is mixed on purpose: ten questions that switch between skills in Reading and Writing and in Math, with extra from the ones you find hardest.
mixed source: Rohrer and colleagues, Journal of Educational Psychology, 2020
feedback short: Feedback
feedback name: Useful feedback beats praise
feedback text: A 2007 review ranked feedback among the strongest influences on learning, about twice the effect of a typical one. Showing a student how to do better helped most, and praise did very little. So when you miss a question here, you see more than the right answer. The explanation tells you why the choice you picked is wrong, then takes you through the solution step by step, with colors, figures and calculator steps where they help. You can check why the other choices are wrong too.
feedback source: Hattie and Timperley, Review of Educational Research, 2007
tutoring short: Tutoring
tutoring name: Tutoring raises results
tutoring text: Across 89 randomized trials, students tutored one-on-one or in small groups learned more, on average, than similar students who were not tutored. A tutor can hear how you got to an answer and correct it right there. You can learn in a live online class of up to ${w(CLASS)}, which meets ${w(MP.classesPerWeek)} times a week, or in a private session every week. Your tutor sees the questions you missed on Karman, so your time goes to the skills you need.
tutoring source: Nickow, Oreopoulos and Quan, American Educational Research Journal, 2024
steps short: Small steps
steps name: Small steps add up to more time
steps text: In an experiment with 9,108 crisis-line volunteers, people given a small goal for every week or two volunteered 7 to 8 percent more hours than people told to do a little each week toward one big goal. We use the same idea, one day at a time. The Challenge is two hard questions a day, one in Reading and Writing and one in Math, and it's free on every plan. Finish it and you keep your streak, and one missed day in a week won't break it.
steps source: Rai and colleagues, Journal of Applied Psychology, 2023
ai short: AI
ai name: AI that hands over the answer backfires
ai text: Nearly 1,000 high school students practiced math with AI. With a plain chatbot, practice scores were 48% higher, but exam scores were 17% lower than with no AI at all. With hints instead of answers, practice was 127% higher and exam scores matched those of students with no AI. So we don't hand you the answer. If you're stuck on a practice question, you can open a hint, then solve it yourself. A question you solve with a hint doesn't count toward your skill's next level.
ai source: Bastani and colleagues, PNAS, 2025
read link: Read the study

## 84 Research: a week
headline: What that looks like in a week
study label: The study behind it:
studies label: The studies behind it:
every day: The Challenge = Two hard questions = steps | The Daily 10 = Ten questions: your hardest skills, skills due for review, and new ones = mixed, spacing
every week: Live teaching, in the Cohort or private tutoring = Classes of up to ${w(CLASS)}, or one-on-one | Skill practice = Questions that get harder or easier as you answer = retrieval, ai | Time trials = Questions on your skills, at the SAT's pace or faster = review
along the way: Full-length practice tests = Timed and scored like the real exam = review, retrieval | The study plan = A few skills to work on each week, chosen from how you're doing = steps

## 83 Research: close
headline: Try it before you pay
text: The free plan has ${FREE.questionLimit} practice questions and a full-length practice test.
button: Get your study plan
`;
