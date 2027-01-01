// A timed section's answers while it is worked (reliability A10, 2026-12-22): held here for the submit,
// and sent to the server as each is given (POST /api/play/answers), so a closed tab, a dead battery or
// another device never loses them. The student waits for none of it: one send at a time, in the
// background, and one that fails is sent again. Nothing comes back: no answer is graded or shown until
// the section is submitted.
import { clearAnswerTimes, keepAnswerTime, settleAnswers, type TimedAnswer } from "./answer-times";
import { givenAfter } from "./server-clock";

const AGAIN_MS = 5_000;

export type SentAnswer = { questionId: string; answer: string | null; at: string };

/** False: not saved, to be sent again. "over": not saved, for the section was handed in (on another device) or set
 *  aside. */
export type Saved = boolean | "over";

export async function postAnswers(runId: string, answers: SentAnswer[]): Promise<Saved> {
  const res = await fetch("/api/play/answers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ runId, answers }),
    // goes through even when the tab is closed right after the pick
    keepalive: true,
  });
  if (res.status === 409) return "over";
  // refused (not theirs, or not an answer): the same answer again would be refused again. Signed out for a
  // moment, too slow or too busy is not a refusal
  return (
    res.ok || (res.status >= 400 && res.status < 500 && ![401, 408, 425, 429].includes(res.status))
  );
}

export type KeptAnswers = ReturnType<typeof keepAnswers>;

export function keepAnswers({
  runId,
  attemptKey,
  questionIds,
  picked = {},
  offset = 0,
  send = (answers) => postAnswers(runId, answers),
}: {
  runId: string;
  /** The tab's memory of this section (workspace.ts). */
  attemptKey: string;
  questionIds: readonly string[];
  /** The answers the server has, from this tab or another device (RunView.picked). */
  picked?: Readonly<Record<string, TimedAnswer>>;
  /** How far the server's clock is ahead of this device's (ms). */
  offset?: number;
  send?: (answers: SentAnswer[]) => Promise<Saved>;
}) {
  let ahead = offset;
  const now = (before?: string) => givenAfter(Date.now() + ahead, before);
  const held = new Map<string, { answer: string | null; at: string }>();
  let waiting = new Map<string, SentAnswer>();
  let sending = false;
  /** The section is over: these could not be saved, and nothing more is sent. */
  const refused = new Set<string>();
  let onOver: ((lost: number) => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  for (const [id, a] of Object.entries(settleAnswers(attemptKey, questionIds, picked))) {
    const at = a.at ?? now();
    held.set(id, { answer: a.answer, at });
    if (a.unsent) waiting.set(id, { questionId: id, answer: a.answer, at });
  }

  async function flush(): Promise<void> {
    clearTimeout(timer);
    if (sending || !waiting.size || refused.size) return;
    sending = true;
    const batch = waiting;
    waiting = new Map();
    const saved = await send([...batch.values()]).catch(() => false);
    sending = false;
    if (saved === "over") {
      for (const id of [...batch.keys(), ...waiting.keys()]) refused.add(id);
      return onOver?.(refused.size);
    }
    if (saved) return flush();
    // what was picked meanwhile stands over the batch that failed
    waiting = new Map([...batch, ...waiting]);
    timer = setTimeout(() => void flush(), AGAIN_MS);
  }

  return {
    /** An answer given, changed or cleared. The quiz screen also reports what it shows after a reload:
     *  the same answer again is not a new one. */
    pick(questionId: string, answer: string | null) {
      const value = answer || null;
      if ((held.get(questionId)?.answer ?? null) === value) return;
      const at = now(held.get(questionId)?.at);
      held.set(questionId, { answer: value, at });
      keepAnswerTime(attemptKey, questionId, at, value);
      waiting.set(questionId, { questionId, answer: value, at });
      void flush();
    },
    flush: () => void flush(),
    /** Called with how many answers were refused, once the section turns out to be over. */
    whenOver: (tell: (lost: number) => void) => {
      onOver = tell;
      if (refused.size) tell(refused.size);
    },
    /** How many answers Karman does not have yet. */
    unsent: () => new Set([...waiting.keys(), ...refused]).size,
    /** What the server has now: an answer given later on another device takes the place of this one's. */
    take(picked: Readonly<Record<string, TimedAnswer>>): Record<string, string | null> {
      const when = (at: string | null | undefined) => (at ? Date.parse(at) : 0);
      for (const id of questionIds) {
        const theirs = picked[id];
        if (!theirs?.at || when(theirs.at) <= when(held.get(id)?.at)) continue;
        held.set(id, { answer: theirs.answer, at: theirs.at });
        waiting.delete(id);
        keepAnswerTime(attemptKey, id, theirs.at, theirs.answer);
      }
      return Object.fromEntries(questionIds.map((id) => [id, held.get(id)?.answer ?? null]));
    },
    /** The server's clock was read again: this device's own had been set. */
    setOffset: (offset: number) => void (ahead = offset),
    /** Nothing more is sent again (the section was submitted, or left). */
    stop: () => clearTimeout(timer),
    /** The answers as they stand, for the submit. */
    answers: (): Record<string, string> =>
      Object.fromEntries([...held].flatMap(([id, a]) => (a.answer ? [[id, a.answer]] : []))),
    /** When each was given, a cleared one too: the server keeps the later of two devices' answers. */
    given: (): Record<string, string> => Object.fromEntries([...held].map(([id, a]) => [id, a.at])),
    /** Submitted: the tab forgets when its answers were given. */
    forget: () => {
      waiting.clear();
      clearTimeout(timer);
      clearAnswerTimes(attemptKey);
    },
  };
}
