/*
 * Server only. One start, one run: the same set, endless run or time trial started in two tabs at once
 * (or sent again by a slow phone) is one run, as the Daily 10 is one a day (2026-12-28). Each start looked
 * for an open run, found none and made its own under a random key, so both were saved.
 *
 * The key now says what the start came after: the open run it takes the place of, if any, and the student's
 * last answer. Both are read by every start anyway. Two starts at once have the same key, the table takes
 * one of them (UNIQUE (student_id, run_key)), and the other is handed the one that was saved.
 */
import { insertRunOnce, type NewRun } from "./run-store";
import type { RunRecord } from "./run-types";

export type Before = {
  /** The open run this one takes the place of (nobody answered it, or its time is up). */
  open: RunRecord | null;
  /** When each question was last answered (answeredInRuns). */
  answered: ReadonlyMap<string, string>;
};

const lastAnswer = (answered: Before["answered"]) => {
  let last = "";
  for (const at of answered.values()) if (at > last) last = at;
  return last || "none";
};

/** Saves the run, or hands back the one another start saved a moment ago. `key` tells apart what is not the
 *  same start (a scope, an aim). */
export async function insertOneStart(
  input: Omit<NewRun, "runKey">,
  key: string,
  { open, answered }: Before
): Promise<{ run: RunRecord; made: boolean }> {
  const after = `${open?.id ?? "none"}:${lastAnswer(answered)}`;
  const found = await insertRunOnce({ ...input, runKey: `${key}:after:${after}` });
  // the saved one is over already, or was set aside: this start is for a new one
  const over = !found.made && (found.run.completedAt || found.run.scope !== input.scope);
  return over ? insertRunOnce({ ...input, runKey: `${key}:${crypto.randomUUID()}` }) : found;
}
