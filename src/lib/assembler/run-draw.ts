/* Server only. A run's view with the words it shows, and no others, read from the bank. */
import type { RunRecord, RunResponse, RunView } from "./run-types";
import { buildView, wordsShown } from "./run-view";
import { withQuestions } from "./run-questions";

/** `from`: how many questions the screen has already (RunView.from). */
export async function drawRun(
  run: RunRecord,
  responses: readonly RunResponse[],
  from = 0
): Promise<RunView> {
  return buildView(await withQuestions(run, wordsShown(run, responses, from)), responses, from);
}
