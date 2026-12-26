/*
 * Where the student portal sends a student to answer questions. One contract between the
 * portal (Today, Homework, Library) and the quiz-flows session, which builds the Daily 10,
 * practice sets, Domain quizzes, time trials and full-length tests on the shared quiz screen.
 *
 * Every path here is stable: the portal links to it, and the quiz flows own the page. A flow
 * whose page doesn't exist yet is marked `ready: false`, and the portal shows it as an honest
 * "not open yet" line with no link, so no button leads to a missing page. When a flow lands,
 * flip its `ready` to true (and keep the path).
 *
 * The quiz-flows session (branch claude/overnight-quiz-7856ae, merging into claude/overnight-ship)
 * built the Daily 10, practice sets, Domain quizzes and full-length tests at the paths below.
 * Time trials followed on 2026-11-12 (branch claude/mvp-student-trials).
 */

export interface QuizRoute {
  path: string;
  ready: boolean;
}

/** The Challenge question: two hard questions a day, one Math and one Reading and Writing. */
export const CHALLENGE: QuizRoute = { path: "/learn/daily", ready: true };

/** The Daily 10: Today's main button until it's done for the day (founder, 2026-11-08). */
export const DAILY_10: QuizRoute = { path: "/learn/daily-ten", ready: true };

/** An 8-question practice set, adaptive within the set, that moves the skill's level. */
export const practiceSet = (skillId: string): QuizRoute => ({
  path: `/learn/set/${encodeURIComponent(skillId)}`,
  ready: true,
});

/** A Domain quiz: about 12 questions that can raise several skills at once. */
export const domainQuiz = (domainId: string): QuizRoute => ({
  path: `/learn/domain/${encodeURIComponent(domainId)}`,
  ready: true,
});

/** Time trials: one section against the clock, from the real SAT time down to 0.8 of it.
 *  `?section=reading` or `?section=math` goes straight to that section's next round. */
export const TIME_TRIAL: QuizRoute = { path: "/learn/time-trial", ready: true };

/** Full-length exams: the list of twenty, which opens the next one (src/app/learn/tests). The number
 *  is kept for callers; exams go in order, so the list decides which one starts. */
export const fullLengthTest = (_form: number): QuizRoute => ({
  path: "/learn/tests",
  ready: true,
});

/** The level check: one timed part a section, which ends in a score and starts the study plan. Left half
 *  way, it opens where the student was. */
export const LEVEL_CHECK: QuizRoute = { path: "/learn/diagnostic", ready: true };

/** A strategy quiz: the compass, at most five questions on one skill's strategy, opened from the
 *  end of that skill's lesson (overnight build, 2026-11-22). */
export const strategyQuiz = (skillId: string): QuizRoute => ({
  path: `/learn/strategy/${encodeURIComponent(skillId)}`,
  ready: true,
});
