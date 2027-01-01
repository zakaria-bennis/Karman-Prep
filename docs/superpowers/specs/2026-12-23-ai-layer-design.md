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
| The connector to the model   | `src/lib/ai`                                                      | a key for its model                   |
| Ask, and say it back         | `src/lib/question-ask`, `quiz-shell/explain/AskBar.tsx`           | `/admin/ai`                           |
| Talking                      | `src/lib/voice`, `/api/play/talk`                                 | `/admin/ai`                           |
| Memory                       | `src/lib/student-memory`, table `student_notes`                   | with the ask bar                      |
| Reading transcripts          | `student-memory/read-session.ts`, `tutor-portal/zoom-catch-up.ts` | `/admin/ai`                           |
| The exam's check             | `src/lib/exams/held.ts`                                           | none: it needs notes to show anything |
| "Try one like it" by this AI | `src/lib/remix/karman.ts`                                         | `/admin/ai`                           |

## Rules it keeps

- **The model never decides what is right.** It is given the checked answer and explanation, and explains them.
- **A note is about SAT thinking, never the person.** One line, no student's words, nothing about mood, health or
  home. Students and parents never see a note word for word. Tutors see it as why a skill is missed.
- **Nobody is named to the model.** In the one call every part shares (`src/lib/ai/ask-json.ts`), the names we know
  become S1, T1 and P1, schools become [school 1], and emails, numbers, links and ids are removed
  (`src/lib/ai/names.ts`). The names and schools are put back in the answer. A name nobody told us, such as a
  sibling's, can still be in it.
- **A mix-up is over by proof.** Three right on later days, with at most one in five missed. Otherwise it fades
  after 45 days.
- **A recording that could be two sessions is kept for neither.**
- **No voice recording is stored.** The reply's text is deleted once it is read out, or by the next day.
- **Words that sound like danger** always get the 988 reply and an alert, even when the model does not answer.

## The model

DeepSeek V4.1 Flash (`deepseek-flash`) for every part (founder, 2026-12-31). `src/lib/ai/host.ts` is the one place
that decides the company, the model and the key. `AI_MODEL` moves every part, `AI_MODEL_<PART>` one alone. The adapter
for Claude stays as the way back by a setting; nothing uses it. OpenAI's free safety check on chat messages
(`src/lib/moderation/providers.ts`) is not a part of Karman's AI and stays beside it.

DeepSeek itself runs its model (founder, 2026-12-31, having been told of the hosts in the United States). It
stores data in China, may train on what it is sent, asks that under-18s read its terms with a guardian, and says it
does not knowingly process children's data. So what is sent stays small: no name, school, email or account id.

How long it thinks first (`effort`): not at all for the check on chat messages and the contact sorter; a little for
the tutor, handwriting, transcripts, the night chat and the question bar; longer for statuses, remixes, reply drafts
and score reports.

The after-hours chat is given a sent question's checked answer and explanation once the student may read them
(`src/lib/chat-assistant/sent-question.ts`), and the student's notes. Without the answer it only helps them think.

## Cost

Every call is added to `ai_spend`, one row a day for each part and model (`src/lib/ai/ledger.ts`), the check on chat
messages and the voice included. At `AI_DAILY_CAP` dollars together (20 when empty) the tutor, the voice, handwriting,
transcripts, remixes, statuses, homework picks and recaps stop for the day. The check on chat messages, the night chat,
the question bar, reply drafts and score reports go on.

A typed question costs about 0.6 cents on Sonnet 5.6 (measured on 27 questions, 2026-12-22) and about a tenth of a cent
on DeepSeek (an estimate). Speech is Cloudflare's: hearing costs $0.0005 a minute and speaking $0.03 for 1,000
letters, so roughly 1.5 cents for a spoken turn on top.

## Limits

An hour of talking a month on Pro, Cohort and Private; none on Free. 1,000 minutes a day for everyone together
(`VOICE_MOST_MINUTES`). The ask bar's and the remix's daily limits are in their own `model.ts` and `settings.ts`.

## Not proven yet

No real call has been made through this connector, to Cloudflare's speech or to Zoom: a paid test waits for his yes, and
the Zoom app is not registered. Before a switch goes on: 50 questions read by a person, one spoken turn on an iPhone, and one
real session's transcript.

## For the lawyer: draft privacy wording, not on the site

To add with the switches, not before:

> **Anthropic (United States), and later DeepSeek (China).** AI: answers questions students ask about a question they missed, and reads transcripts of
> sessions and classes, with names removed, to note which SAT ideas a student finds hard.
>
> **Cloudflare.** Speech: when a student chooses to talk to the tutor, turns their words into text and the reply
> into sound. We do not keep the recording.

Also to settle: telling families that sessions are recorded and read this way, and consent under 13 and under 18.
