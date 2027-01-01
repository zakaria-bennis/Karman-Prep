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

Claude Sonnet 5.6 for the tutor and "Try one like it", DeepSeek V4.1 Flash (`deepseek-flash`) for every other part
(founder, 2026-12-31). On 72 real questions, read blind, Sonnet had none wrong and DeepSeek four or five.
`src/lib/ai/host.ts` is the one place that decides the company, the model and the key, and no setting is needed for
this. `AI_MODEL_<PART>` moves one part, and `AI_MODEL` every part but those two. A part whose key is missing or refused
rests; the other company is never asked in its place. OpenAI's free safety check on chat messages
(`src/lib/moderation/providers.ts`) is not a part of Karman's AI and stays beside it.

DeepSeek itself runs its model (founder, 2026-12-31, having been told of the hosts in the United States). It
stores data in China, may train on what it is sent, asks that under-18s read its terms with a guardian, and says it
does not knowingly process children's data. Anthropic does not train on what it is sent, and has guidelines for
products that serve minors. So what is sent to either stays small: no name, school, email or account id.

How long it thinks first (`effort`): not at all for the check on chat messages and the contact sorter; a little for
the tutor, handwriting, transcripts, the night chat and the question bar; longer for statuses, remixes, reply drafts
and score reports.

The after-hours chat is given a sent question's checked answer and explanation once the student may read them
(`src/lib/chat-assistant/sent-question.ts`), and the student's notes. Without the answer it only helps them think.

## Cost

Every call is added to `ai_spend`, one row a day for each part and model (`src/lib/ai/ledger.ts`), the check on chat
messages and the voice included. Together they stop for the day at 1 cent for each student who answered a question in
the last seven days, never below $20 and never above $100 (founder, 2026-12-31). The three numbers are in
`src/lib/ai/day-stop.ts`; `AI_DAY_LEAST`, `AI_DAY_STUDENT_CENTS` and `AI_DAY_MOST` change them. The two-minute job counts
the students once an hour and emails the founder at 80 percent and at the stop (`src/lib/ai/watch-spending.ts`).

At the stop the tutor, the voice, handwriting, transcripts, remixes, statuses, homework picks, recaps and the sorting of
contact messages rest until midnight Central. The check on chat messages is never asked whether the day has room, so
nothing the tutor costs can turn it off. The night chat, the question bar, reply drafts and score reports go on too.

Each company is counted at its own prices (`src/lib/ai/spend.ts`), toward the one daily stop. A typed question costs
about 0.6 cents on Sonnet 5.6 (measured on 27 questions, 2026-12-22), so the 1 cent is between one and two questions for each active student a day. Speech is Cloudflare's: hearing costs $0.0005 a minute and speaking $0.03 for 1,000
letters, so roughly 1.5 cents for a spoken turn on top.

## Limits

An hour of talking a month on Pro, Cohort and Private; none on Free. 1,000 minutes a day for everyone together
(`VOICE_MOST_MINUTES`). The ask bar's and the remix's daily limits are in their own `model.ts` and `settings.ts`.

## Not proven yet

The tutor was tried on 72 real questions with each model (2026-12-31), by script and not through the live site. Try one
like it, the night chat, the question bar, reply drafts, recaps, homework picks and score reports have not been tried
with a real model, nor Cloudflare's speech or Zoom: a paid test waits for his yes. Before a switch goes on: one spoken
turn on an iPhone, and one real session's transcript.

## For the lawyer: draft privacy wording, not on the site

To add with the switches, not before:

> **AI providers.** Help us answer questions, check work, write new practice questions, turn speech into text and back,
> review messages and prepare updates. They are sent what visitors, students, families and tutors write to us, pictures
> of handwriting, pictures attached to messages, session transcripts, score reports with personal details covered, and
> the practice answers and skill notes that go with a student's question. Before we send anything we remove the names,
> schools, email addresses and phone numbers we can recognize. We cannot catch every one. Some of these providers may
> handle what they are sent outside the United States.
>
> We do not keep voice recordings or pictures of handwriting after we answer you. Our AI providers may keep what they
> are sent, under their own terms. Some may use a small part of it, with identities removed, to improve their services.
>
> Karman's tutor and its night chat are AI, not people, and they can be wrong.

Also to settle: telling families that sessions are recorded and read this way, and consent under 13 and under 18.
