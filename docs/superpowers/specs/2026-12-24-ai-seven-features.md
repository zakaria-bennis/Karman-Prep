# The seven AI features, and how each one ties to the student

Founder, 2026-12-24: "when you build, I want you to think and keep in mind that these features need to tie
into a cohesive ecosystem centered around the student." The rule from the AI layer still holds: a feature
ships only if it uses what Karman knows about the student (`student_notes`, their answers), or adds to it.
The list they come from is `prototypes/AI-PLAN-2026-12-24.md`. They are built in this order, one at a time.

| Feature                                 | What it uses                                     | What it adds                                                                            |
| --------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| 1. Control page, and "This looks wrong" | The answer a student doubted                     | A doubted note is set aside until the founder decides; his correction teaches the tutor |
| 2. Three hints, one at a time           | The student's open notes choose the first hint   | How many hints it took, so a right answer with help is not counted as known             |
| 3. Photo of paper work                  | The same checker as writing on the screen        | The step that went wrong, as a note on that skill (writing too: it keeps none today)    |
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
