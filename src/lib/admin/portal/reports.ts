import "server-only";
/*
 * The questions someone said are wrong, and what became of them: students' reports (flagged_questions), flags on an
 * import (question_import_flags) and generated questions pulled out (generated_question_reports). The menu, the bank
 * and the Reports page count the same ones. A generated report has no "dealt with" of its own in the database, so that
 * one is kept in the founder's log, as a reported remix is.
 */
import { flagReasonLabel } from "@/lib/admin/bank";
import { readAllCounted } from "@/lib/db/read-all";
import { SETTLED, settledAt } from "./activity";
import { adb, count } from "./db";

export type ReportKind = "student" | "import" | "generated";

/** What the log calls a generated report. */
export const GENERATED = "report:generated-";

const NO_WORDS = "Something is wrong with this one";

/** The generated reports not dealt with. Throws when unread. */
export async function openGenerated(settled: Promise<ReadonlyMap<string, string>> = settledAt()) {
  const [all, done] = await Promise.all([
    readAllCounted<{ id: string; question_id: string; reason: string; created_at: string }>(
      (from, to, counted) =>
        adb()
          .from("generated_question_reports")
          .select("id, question_id, reason, created_at", counted)
          .order("id")
          .range(from, to)
    ),
    settled,
  ]);
  return all.filter((r) => !done.has(`${GENERATED}${r.id}`));
}

/** How many of the three kinds wait on him. Null when the students' own cannot be read: never shown as none. */
export async function reportsWaiting(
  settled: Promise<ReadonlyMap<string, string>> = settledAt()
): Promise<number | null> {
  const db = adb();
  const [students, imports, generated] = await Promise.all([
    count(
      db.from("flagged_questions").select("*", { count: "exact", head: true }).eq("resolved", false)
    ),
    count(
      db
        .from("question_import_flags")
        .select("*", { count: "exact", head: true })
        .eq("status", "open")
    ),
    openGenerated(settled).then(
      (all) => all.length,
      () => null
    ),
  ]);
  return students === null ? null : students + (imports ?? 0) + (generated ?? 0);
}

/** How many of the reports dealt with are listed: the newest. */
export const DEALT = 20;
export interface Dealt {
  id: string;
  kind: ReportKind;
  questionId: string;
  note: string;
  at: string;
}

/** The reports of every kind that were dealt with last, by the founder or by a tutor. Null when unread. */
export async function loadDealtWith(): Promise<Dealt[] | null> {
  const db = adb();
  const [students, imports, log] = await Promise.all([
    db
      .from("flagged_questions")
      .select("id, question_id, flag_note, resolved_at")
      .eq("resolved", true)
      .not("resolved_at", "is", null)
      .order("resolved_at", { ascending: false })
      .limit(DEALT),
    db
      .from("question_import_flags")
      .select("id, question_id, reason, note, resolved_at")
      .eq("status", "resolved")
      .not("resolved_at", "is", null)
      .order("resolved_at", { ascending: false })
      .limit(DEALT),
    db
      .from("admin_activity")
      .select("subject, at")
      .eq("action", SETTLED)
      .like("subject", `${GENERATED}%`)
      .order("at", { ascending: false })
      .limit(DEALT),
  ]);
  if (students.error || imports.error || log.error) return null;
  const when = new Map(
    ((log.data ?? []) as { subject: string; at: string }[]).map((l) => [
      l.subject.slice(GENERATED.length),
      l.at,
    ])
  );
  const generated = when.size
    ? await db
        .from("generated_question_reports")
        .select("id, question_id, reason")
        .in("id", [...when.keys()])
    : { data: [], error: null };
  if (generated.error) return null;
  type Row = {
    id: string;
    question_id: string;
    flag_note?: string | null;
    note?: string | null;
    reason?: string;
    resolved_at: string;
  };
  return [
    ...((students.data ?? []) as Row[]).map((r) => ({
      id: r.id,
      kind: "student" as const,
      questionId: r.question_id,
      note: r.flag_note?.trim() || NO_WORDS,
      at: r.resolved_at,
    })),
    ...((imports.data ?? []) as Row[]).map((r) => ({
      id: r.id,
      kind: "import" as const,
      questionId: r.question_id,
      note: r.note?.trim() || flagReasonLabel(r.reason ?? "other"),
      at: r.resolved_at,
    })),
    ...((generated.data ?? []) as Row[]).map((r) => ({
      id: r.id,
      kind: "generated" as const,
      questionId: r.question_id,
      note: r.reason || NO_WORDS,
      at: when.get(r.id)!,
    })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, DEALT);
}
