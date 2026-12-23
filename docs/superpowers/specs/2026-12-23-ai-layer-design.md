# Karman's AI: one tutor with one memory

Asked for and approved by the founder on December 22 and 23, 2026. Built on `claude/ai-layer`. Every part is off
until he turns it on.

## What it is for

A student misses a question for a reason. Most products mark it wrong and move on. Here the reason is found, kept,
and used until it is gone:

1. The student asks about a missed question, by typing or out loud.
2. They say the idea back in their own words, and Karman says whether they have it.
3. They prove it alone on a new question of the same kind ("Try one like it").
4. Karman remembers the wrong idea in one line.
5. The study plan, the Daily 10, the tutor's homework picks and the tutor itself use that line.
6. The next full-length exam checks it. If every question on that skill was right, the result says so.

Tutors type nothing. They teach and assign homework. What happened in a session comes from Zoom's transcript.

## The parts

| Part                         | Where                                                             | Switch                                |
| ---------------------------- | ----------------------------------------------------------------- | ------------------------------------- |
| The connector to the model   | `src/lib/ai`                                                      | `AI_API_KEY`                          |
| Ask, and say it back         | `src/lib/question-ask`, `quiz-shell/explain/AskBar.tsx`           | `QUESTION_ASK=on`                     |
| Talking                      | `src/lib/voice`, `/api/play/talk`                                 | `QUESTION_VOICE=on`                   |
| Memory                       | `src/lib/student-memory`, table `student_notes`                   | with the ask bar                      |
| Reading transcripts          | `student-memory/read-session.ts`, `tutor-portal/zoom-catch-up.ts` | `SESSION_MEMORY=on`                   |
| The exam's check             | `src/lib/exams/held.ts`                                           | none: it needs notes to show anything |
| "Try one like it" by this AI | `src/lib/remix/karman.ts`                                         | `QUESTION_REMIX_WRITER=karman`        |

## Rules it keeps

- **The model never decides what is right.** It is given the checked answer and explanation, and explains them.
- **A note is about SAT thinking, never the person.** One line, no student's words, nothing about mood, health or
  home. Students and parents never see a note word for word. Tutors see it as why a skill is missed.
- **Nobody is named to the model.** Before a transcript leaves, names become Tutor, S1, S2, and addresses, numbers
  and links are removed. A name nobody told us, such as a sibling's, can still be in it.
- **A mix-up is over by proof.** Three right on later days, with at most one in five missed. Otherwise it fades
  after 45 days.
- **A recording that could be two sessions is kept for neither.**
- **No voice recording is stored.** The reply's text is deleted once it is read out, or by the next day.
- **Words that sound like danger** always get the 988 reply and an alert, even when the model does not answer.

## The model

DeepSeek V4.1 Flash, run by DeepSeek itself (founder, 2026-12-23, having been told of the hosts in the United States).
DeepSeek stores data in China, may train on what it is sent, asks that under-18s read its terms with a guardian, and
says it does not knowingly process children's data. So what is sent stays small: the question, its explanation, what
the student asked and one-line notes, with no name, email or account id added. When `SESSION_MEMORY` is on, session
transcripts go too, with the known names taken out. `AI_API_URL` and `AI_MODEL` can point at
another host of the same model without a change of code.

Not moved: the after-hours chat, the home page's question bar and chat checks stay on Claude Haiku, which costs less.
Status updates to parents and the remix stay on Claude Opus.

Prices in December 2026, at DeepSeek's own rates: about a tenth of a cent for a typed question (an estimate from
prompt size, not measured). Speech is Cloudflare's: hearing costs $0.0005 a minute and speaking $0.03 for 1,000
letters, so roughly 1.5 cents for a spoken turn, nearly all of it Karman's voice.

## Limits

An hour of talking a month on Pro, Cohort and Private; none on Free. 1,000 minutes a day for everyone together
(`VOICE_MOST_MINUTES`). The ask bar's and the remix's daily limits are in their own `model.ts` and `settings.ts`.

## Not proven yet

No real call has been made to DeepSeek, to Cloudflare's speech or to Zoom: he asked for no paid tests, and the Zoom
app is not registered. Before a switch goes on: 50 questions read by a person, one spoken turn on an iPhone, and one
real session's transcript.

## For the lawyer: draft privacy wording, not on the site

To add with the switches, not before:

> **DeepSeek (China).** AI: answers questions students ask about a question they missed, and reads transcripts of
> sessions and classes, with names removed, to note which SAT ideas a student finds hard.
>
> **Cloudflare.** Speech: when a student chooses to talk to the tutor, turns their words into text and the reply
> into sound. We do not keep the recording.

Also to settle: telling families that sessions are recorded and read this way, and consent under 13 and under 18.
