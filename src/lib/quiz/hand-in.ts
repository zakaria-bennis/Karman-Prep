// What a quiz hands in: a timed section (a time trial's round, the level check's sections), through
// POST /api/play/section, and the answer of a question graded at once, through POST /api/play/answer. Neither
// is a server action: Next.js runs a page's actions one at a time, so on a
// stalled connection one sent again would wait behind the one that never answers (an exam's module goes the
// same way: components/learn/exam/send-submit.ts).
import type { actionAnswerChallenge } from "@/app/learn/play-actions";
import type { actionAnswerRunQuestion, RunActionResult } from "@/app/learn/quiz-run-actions";
import type { answerSchema, sectionSchema } from "@/lib/assembler/runs";
import type { RunView } from "@/lib/assembler/run-types";
import type { z } from "zod";
import type { nearLimitSchema } from "./near-limit";

/** One that has not answered by then did not get through (long enough for the scoring on a slow
 *  connection). Sent again it is safe: the server grades a section once. */
export const SUBMIT_GIVES_UP_MS = 25_000;
/** Time is up and it did not get through: how long before it is sent again. */
export const SEND_AGAIN_MS = 5_000;

/** `read`, or `late` once `ms` have passed without an answer. */
export function within<T>(read: Promise<T>, ms: number, late: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const gaveUp = new Promise<T>((done) => (timer = setTimeout(() => done(late), ms)));
  return Promise.race([read, gaveUp]).finally(() => clearTimeout(timer));
}

export type HandedIn = z.input<typeof sectionSchema>;
type Result = RunActionResult<RunView>;

/** Karman's answer, or null when none came. */
async function post<T extends { ok: boolean }>(path: string, body: object): Promise<T | null> {
  const stop = new AbortController();
  const sent = fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body),
    signal: stop.signal,
  })
    .then(async (res) => (await res.json()) as T)
    .then((r) => (typeof r?.ok === "boolean" ? r : null))
    .catch(() => null);
  const answer = await within(sent, SUBMIT_GIVES_UP_MS, null);
  if (!answer) stop.abort();
  return answer;
}

type Graded = Awaited<ReturnType<typeof actionAnswerRunQuestion>>;
type Challenge = Awaited<ReturnType<typeof actionAnswerChallenge>>;

/** Gives Karman's answer, and throws when none came in time: it may have arrived all the same, and the same
 *  one sent again gets the same grade. */
async function heard<T extends { ok: boolean }>(path: string, body: object): Promise<T> {
  const graded = await post<T>(path, body);
  if (!graded) throw new Error("Answer not sent");
  return graded;
}

/** Sends the answer of a question graded at once, and gives its grade. */
export const sendAnswer = (input: z.input<typeof answerSchema> & z.input<typeof nearLimitSchema>) =>
  heard<Graded>("/api/play/answer", input);

/** The same for one of the day's challenge questions. */
export const sendChallenge = (input: Parameters<typeof actionAnswerChallenge>[0]) =>
  heard<Challenge>("/api/play/challenge", input);

/** Hands the section in, and gives Karman's answer. With time left it throws when none came, and the
 *  student sends it again. Once the time is up the clock will not ask again, so it is sent until Karman
 *  has it or refuses it (the plan's limit, a round that is over), while the quiz is on screen. */
export async function handIn(
  /** Asked at every send: the answers as they stood at Submit, or once the time is up, as it ran out. */
  section: () => HandedIn,
  {
    timeUp,
    here,
    onMissed,
  }: {
    timeUp(): boolean;
    /** The quiz is still on screen. */
    here(): boolean;
    /** It did not get through, and is about to be sent again. */
    onMissed(): void;
  }
): Promise<Result> {
  for (;;) {
    const answer = await post<Result>("/api/play/section", section());
    if (answer && (answer.ok || !answer.passing || !timeUp())) return answer;
    if (!timeUp() || !here()) break;
    onMissed();
    await new Promise((go) => setTimeout(go, SEND_AGAIN_MS));
    if (!here()) break;
  }
  throw new Error("Section not handed in");
}
