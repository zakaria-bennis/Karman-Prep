# Worth a look: answer-pattern signals for tutors

Built 2026-12-01. Founder, 2026-11-17: "know with as much information as possible if the student is
cheating."

## Off for now

One switch turns it on: `WORTH_A_LOOK_ON` in `src/lib/integrity/switch.ts`. It is off (2026-12-16): to be
turned on after the first real students. While it is off, the tutor's action reads nothing and the
student page draws nothing.

## Principles

- A signal is evidence for a tutor to look at. It is never proof and never an accusation.
- No automatic penalty. Nothing here changes a grade, a level, a score, coins or access.
- Only the student's tutor (and an admin) sees it. Students and parents never do.
- It records nothing new. Every signal is worked out from what was already kept.
- **The thresholds are first guesses. They have not been checked against real students.** They are in
  one place, `RULES` in `src/lib/integrity/signals.ts`.

## What is recorded today (nothing added by this work)

| Where                        | What                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quiz_run_responses`         | The answer, right or wrong, the question's level (1 to 7), the skill, seconds, hint used, when                                                                                                                                                                                                                                                                                                                                      |
| `quiz_response_signals`      | Per question in a quiz run, reported by the browser: working time, time off the page and how many times it was left, idle time, time to the first action, every choice picked in order, cross-outs, calculator opens and time, time on the explanation, visits, pastes, copies, screenshot keys, developer-tool keys, marked for review, touch or mouse or keys, the screen (width, height, touch, second screen, time zone offset) |
| `exam_responses`             | Per exam question: the answer, right or wrong, seconds, number of changes, flagged                                                                                                                                                                                                                                                                                                                                                  |
| `quiz_runs`, `exam_sittings` | Which set or exam, when it began and ended                                                                                                                                                                                                                                                                                                                                                                                          |

Also in place, and not part of the signals: the question is hidden when the window loses focus
(`use-guard.ts`), and answers that come too fast are refused (`src/lib/assembler/pace-guard.ts`).

Exams keep no browser record, so on an exam only the speed, the rise and the classmate signals can
appear.

## The signals

Sets from the last 30 days can raise a signal. The 30 days before that are read only for comparison.
A hard question is level 5, 6 or 7.

| Signal                            | Raised when                                                                                                                                                                                                            | Left out                                                                                                            |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Right faster than reading         | In one set, 3 or more hard questions answered right in less time than their words take to read at 12 words a second (never under 3 seconds), and at least 60% of the hard questions answered that fast were right      | Questions met before; answers with no time kept; a student clicking through at random (right about 25% of the time) |
| Sudden rise on hard questions     | A set with 6 or more hard questions at 85% right or better, when 45% or fewer of the 20 hard questions just before it were right (at least 12 needed)                                                                  | Questions met before; a slow, steady improvement (it lifts the "before" number)                                     |
| Away, then right                  | In one set, 2 or more right answers where the time off the page was 20 seconds or more and longer than the time worked on the question                                                                                 | Exams (no record); a single question                                                                                |
| Pasted answers                    | 2 or more typed answers in the 30 days with something pasted in                                                                                                                                                        | Pastes on multiple-choice questions                                                                                 |
| Copies and screenshots            | In one set, 3 or more questions with a copy, screenshot keys or developer-tool keys                                                                                                                                    | One or two                                                                                                          |
| Same wrong answers as a classmate | With one classmate in the same class: 6 or more questions both missed within 48 hours of each other, and 85% or more of them with the same wrong answer                                                                | Right answers (they agree anyway); blank answers; shown only to a tutor who leads that class                        |
| Two devices in turn               | Three answers in a row, each within 10 minutes of the last, from one device, then a different one, then the first again. Different means a different time zone, or touch against no touch with a different screen size | Moving once from one device to another; a tablet with a keyboard attached; a resized window                         |

## Dropped, because the data cannot say it honestly

- "Quick answers right after coming back to the tab": only the total time away is kept, not when in the
  question it happened. The signal says "more time off the page than on it" instead.
- "The same account signed in at two places": no sign-in or network record is read. The device signal
  uses only the screen facts already kept with each answer.
- Any signal about one single question.

## Where it lives

- `src/lib/integrity/signals.ts`: the rules, pure, tested in `signals.test.ts` with made-up answers.
- `src/lib/integrity/load.ts`: reads one student's answers (service role, read only).
- `src/app/tutor/_portal/actions.ts`, `actionWorthALook`: checks the tutor teaches the student.
- `src/app/tutor/_portal/WorthALook.tsx`: the area on the student's Plan view. Nothing is drawn when
  there is nothing.

## For the privacy policy

No new field is recorded. The policy still owes the cover for what `quiz_response_signals` already
keeps (the list above), and should now also say that a student's tutor may see patterns drawn from
it, including, for a class, that two classmates gave the same wrong answers.
