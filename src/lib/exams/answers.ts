// The rows an exam save writes, and the guarded save itself (save_exam_answers, migration
// 20261209140000_exam_answers_late_save.sql): kept apart from service.ts for its size.
import { GRACE_SECONDS, type PlannedModule } from "./plan";
import type { ExamAnswerInput } from "./service";
import { saveOpenAnswers, type ResponseRow, type SittingRecord } from "./store";

/** The moment an answer was given, on the server's clock: never later than now; now when an older
 *  screen does not say. */
function givenAt(at: string | null | undefined, now: Date): string | null {
  if (at === undefined) return now.toISOString();
  return at && new Date(Math.min(Date.parse(at), now.getTime())).toISOString();
}

/** A submit's own row laid over the saved one: the answer given last is the one graded, whichever
 *  device it came from (the rule save_exam_answers keeps, migration 20261222208100). */
export function laterOf(saved: ResponseRow | undefined, sent: ResponseRow): ResponseRow {
  const time = (r: ResponseRow | undefined) => (r?.answered_at ? Date.parse(r.answered_at) : 0);
  return saved && time(saved) > time(sent) ? saved : sent;
}

export function rowsFor(
  part: PlannedModule,
  answers: readonly ExamAnswerInput[],
  now: Date
): ResponseRow[] {
  const position = new Map(part.questionIds.map((id, i) => [id, i]));
  // one row per question, the last one sent: two rows for one key would fail the whole write
  const last = new Map(answers.map((a) => [a.questionId, a]));
  return [...last.values()]
    .filter((a) => position.has(a.questionId))
    .map((a) => ({
      module: part.key,
      position: position.get(a.questionId)!,
      question_id: a.questionId,
      answer: a.answer && a.answer.trim() ? a.answer.trim().slice(0, 40) : null,
      is_correct: null,
      trial: part.trialIds.includes(a.questionId),
      seconds: Math.max(0, Math.min(86400, Math.round(a.seconds))),
      changes: Math.max(0, Math.min(999, Math.round(a.changes))),
      flagged: a.flagged,
      answered_at: givenAt(a.answeredAt, now),
      ...(a.path ? { path: a.path } : {}),
    }));
}

type Rows = readonly ResponseRow[];
export const saveOpen = (sitting: SittingRecord, part: PlannedModule, rows: Rows, now: Date) =>
  saveOpenAnswers({
    studentId: sitting.studentId,
    sittingId: sitting.id,
    module: part.key,
    rows,
    now,
    graceSeconds: GRACE_SECONDS,
  });
