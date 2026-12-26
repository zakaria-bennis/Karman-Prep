# The seven AI features, and how each one ties to the student

Founder, 2026-12-24: "when you build, I want you to think and keep in mind that these features need to tie
into a cohesive ecosystem centered around the student." The rule from the AI layer still holds: a feature
ships only if it uses what Karman knows about the student (`student_notes`, their answers), or adds to it.
The list they come from is `prototypes/AI-PLAN-2026-12-24.md`. They are built in this order, one at a time.

| Feature                                 | What it uses                                     | What it adds                                                                            |
| --------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| 1. Control page, and "This looks wrong" | The answer a student doubted                     | A doubted note is set aside until the founder decides; his correction teaches the tutor |
| 2. Three hints, one at a time           | The question's own explanation, once published   | How many hints it took, so a right answer with help is not counted as known             |
| 3. Photo of paper work                  | The same checker as writing on the screen        | The step that went wrong, as a note on that skill (writing on the screen too)           |
| 4. Exam note for parents                | `heldSkills`: an old mistake, right in this exam | One sentence to the parent, from stored facts; never a note word for word               |
| 5. Teach this week (schools)            | The notes and misses of a class, counted         | An assignment, whose answers come back to each student's plan                           |
| 6. Saved chats                          | The talk under each question                     | The student reopens it; a parent can read it. Lawyer and founder first                  |
| 7. Safety alerts to parents             | The danger check that already tells the team     | Nothing to memory, ever. Founder's policy and lawyer first                              |

## 1. The control page and "This looks wrong"

**Switches.** Each part is Off, Only me (admin accounts) or Everyone, kept in `admin_switches` and changed at
/admin/ai. This replaces QUESTION_ASK, QUESTION_VOICE, CHECK_WORK, QUESTION_REMIX and SESSION_MEMORY. A part
still needs its key. A switch that is missing or cannot be read is off. Reading transcripts has no "Only me":
a transcript has other people in it. Talking is on only where the tutor is.

**"This looks wrong".** One quiet button under the tutor's latest answer. A press:

1. keeps the question, what was asked and the answer (`ai_answer_reports`), one row however often it is
   pressed. Words that sound like danger are not kept: a person is told, as in the ask bar;
2. takes back what Karman noted from that question, so the plan, the Daily 10 and the tutor stop using it;
3. waits for the founder on Today and at /admin/ai.

He says **Karman was wrong**, with the right thing in his words: the student reads it under the next
explanation they open, and the tutor is given it whenever anyone asks about that question
(`question_corrections`, with no person in it). Or **Karman was right**: the note returns, and the student is
told it was checked. A settled report is deleted after 90 days, and all of a student's go with their account.

**Cost.** `ai_spend` by day and by part, against the day's cap.

## 2. Three hints, one at a time

Practice only, before the answer is in: never a test, and never the Daily 10. The design is the founder's
(2026-12-25): yellow glass under the answers with a light going round it, a pull cord on the button's bulb
whose light goes into the hint, and the key words standing on a gold line, never on a choice.

**The words.** Nothing is written or paid for while a student works (`src/lib/hints/hints.ts`). Hint 1 is the
question's own hint. Hints 2 and 3 are the first steps of its new explanation, while they give nothing away:
the list ends at the last step, or at the first one that is long, speaks of a choice, or says a word only the
right choice has. So a question has one, two or three, and gains them the day its explanation is published.
Of the 5,910 explanations finished by Dec 25: three for 1,880, two for 1,826, one for 2,204.

**What the student's notes do not do.** They do not choose the order: each hint builds on the one before it.
And no hint speaks of an earlier week; "that is barely a hint" (founder).

**What it adds.** The server notes every press on the run (`quiz_runs.hints_taken`). An answer after a hint is
saved as such even if the page was reloaded in between, which used to be lost, and `used_hint` already reaches
the levels, the study plan and the tutor. A reload also brings the opened hints back.

**Written hints (founder, 2026-12-25: "Write them", ten samples passed).** Questions whose explanation gives
fewer than three hints get theirs written: `hints` of `explanation_parts`, one to three of
`{ say, spots }`, used in place of the borrowed ones. `scripts/bank/check-hints.ts` checks a group. This code
has to be live before a question with the field goes into the bank: older code refuses it.

## 3. A photo of paper work

Under "Your work", after a missed math question. The design is the founder's pick of three (2026-12-25): on a
computer, its own camera or a code to scan with a phone, side by side in the explanation; on a phone or a
tablet its own camera opens at once. It goes with the switch "Check my work".

**The photo.** Only the part the view shows is sent, made small, and as a new picture, so nothing a phone
writes into a photo (where it was taken) goes with it. It is read once by the same reader as writing on the
screen, counts as one of the day's readings, and is kept nowhere. A photo with no math in it, or one that could
not be read, says so and leaves what was there. Lines read on the screen before it stay beside it.

**A photo on its side** (`work/photo.ts` sendUpright). The reader first says where the top of the writing
points. When that is not up, it reads nothing: the student's own browser turns the photo and sends it once more,
and only the upright one counts. On two real photos, 18 readings of upright or turned pages: every line of
the question's work was read right, but for one line of faint pencil left out in two of them. Read on its side,
2 to 4 lines of 7 were lost.

**The code** (`src/lib/quiz/check-work/by-phone.ts`). Good for a quarter of an hour, for one question of one
student and one photo that could be read. The phone needs no account. Only a fingerprint of the code is stored
(`work_photo_codes`), with what was found, until the computer picks it up; the daily job deletes the row.

**What it adds** (`slip.ts`, no AI). Where the student went wrong becomes a note on the skill, for writing on
the screen too: the kind of slip when it can be worked out ("subtracts a number that has to be added"), else
the step. A line the student puts right changes the note. Asking about a question and checking it count once.

## 4. A parent hears of a mistake that is gone

- **When:** an exam has two questions or more on a skill with an old mistake, and all of them are right.
- **What:** one sentence, the skill and the count: "2 of 2 right on Circle equations, where Maya used to make
  a mistake." It stands under the exam's score on the parent's page for that day, and in the evening email.
- **Where it comes from:** the exam's own saved result (`held`, `src/lib/exams/held.ts`), the same one the
  student sees at the end of the exam. No AI reads or writes anything, so it costs nothing.
- **Never:** what the mistake was, a word of a note, or a skill that went wrong again.
