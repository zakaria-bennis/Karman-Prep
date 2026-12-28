// A timed section handed in by a quiz: a time trial's round and the level check's sections, through
// POST /api/play/section and not as a server action. Next.js runs a page's actions one at a time, so on a
// stalled connection one sent again would wait behind the one that never answers (an exam's module goes the
// same way: components/learn/exam/send-submit.ts).
import type { RunActionResult } from "@/app/learn/quiz-run-actions";
import type { sectionSchema } from "@/lib/assembler/runs";
import type { RunView } from "@/lib/assembler/run-types";
import type { z } from "zod";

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
async function send(section: HandedIn): Promise<Result | null> {
  const stop = new AbortController();
  const sent = fetch("/api/play/section", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(section),
    signal: stop.signal,
  })
    .then(async (res) => (await res.json()) as Result)
    .then((r) => (typeof r?.ok === "boolean" ? r : null))
    .catch(() => null);
  const answer = await within(sent, SUBMIT_GIVES_UP_MS, null);
  if (!answer) stop.abort();
  return answer;
}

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
    const answer = await send(section());
    if (answer && (answer.ok || !answer.passing || !timeUp())) return answer;
    if (!timeUp() || !here()) break;
    onMissed();
    await new Promise((go) => setTimeout(go, SEND_AGAIN_MS));
    if (!here()) break;
  }
  throw new Error("Section not handed in");
}
