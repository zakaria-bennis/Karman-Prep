import "server-only";
/*
 * The remixes kept (question_remixes) and who was given which (question_remix_tries). The tables are new,
 * so they are read untyped, as the ask bar's are.
 */
import { currentSkillId } from "@/lib/skills/ids72";
import type { SupabaseClient } from "@supabase/supabase-js";
import { untypedAdmin } from "@/lib/school/db";
import { dayKey } from "@/lib/student/streak";
import type { StudentQuizQuestion } from "@/types/quiz";
import type { Aim } from "./aim";
import type { Remix } from "./check";
import type { Made } from "./make";
import { MAKING_MS } from "./settings";

export interface KeptRemix extends Remix {
  id: string;
  sourceId: string;
  skill72: string;
}
export interface Try {
  remixId: string;
  answer: string | null;
  correct: boolean | null;
}
/** One they were given, and how hard it was (aim.ts). */
export interface GivenTry extends Try {
  level: number;
}
/** A finished one, by what it was written for. */
export type Ready = { id: string } & Pick<Aim, "slip"> & { level: number };

const COLUMNS =
  "id, source_question_id, skill72, status, question, answer, explanation, created_at";
interface Row {
  id: string;
  source_question_id: string;
  skill72: string;
  status: "making" | "ready" | "failed" | "pulled";
  question: StudentQuizQuestion | null;
  answer: { answer: string; alsoRight: string[] } | null;
  explanation: Remix["explanation"] | null;
  created_at: string;
}

function kept(row: Row): KeptRemix | null {
  if (!row.question || !row.answer || !row.explanation) return null;
  return {
    id: row.id,
    sourceId: row.source_question_id,
    skill72: currentSkillId(row.skill72),
    question: { ...row.question, id: row.id },
    answer: row.answer.answer,
    alsoRight: row.answer.alsoRight,
    explanation: row.explanation,
  };
}

export function remixStore(db: SupabaseClient = untypedAdmin()) {
  const must = <T>(what: string, r: { data: T; error: { message: string } | null }): T => {
    if (r.error) throw new Error(`${what}: ${r.error.message}`);
    return r.data;
  };
  return {
    /** What this student was given for a question, newest first. */
    async tries(studentId: string, sourceId: string): Promise<GivenTry[]> {
      const rows = must(
        "remix tries",
        await db
          .from("question_remix_tries")
          .select("remix_id, answer, is_correct, question_remixes!inner(level)")
          .eq("student_id", studentId)
          .eq("source_question_id", sourceId)
          .order("given_at", { ascending: false })
          .limit(50)
      ) as unknown as {
        remix_id: string;
        answer: string | null;
        is_correct: boolean | null;
        question_remixes: { level: number } | { level: number }[];
      }[];
      return rows.map((r) => ({
        remixId: r.remix_id,
        answer: r.answer,
        correct: r.is_correct,
        level: [r.question_remixes].flat()[0]?.level ?? 0,
      }));
    },

    /** The finished remixes of a question, oldest first, and one this student is still waiting for. */
    async ofSource(studentId: string, sourceId: string, now: Date) {
      const rows = must(
        "remixes",
        await db
          .from("question_remixes")
          .select("id, status, asked_by, created_at, slip, level")
          .eq("source_question_id", sourceId)
          .in("status", ["ready", "making"])
          .order("seq", { ascending: true })
          .limit(100)
      ) as (Ready & Pick<Row, "status" | "created_at"> & { asked_by: string })[];
      return {
        ready: rows
          .filter((r) => r.status === "ready")
          .map(({ id, slip, level }): Ready => ({ id, slip, level })),
        making:
          rows.find(
            (r) =>
              r.status === "making" &&
              r.asked_by === studentId &&
              now.getTime() - Date.parse(r.created_at) < MAKING_MS
          )?.id ?? null,
      };
    },

    async read(remixId: string): Promise<KeptRemix | null> {
      const row = must(
        "remix",
        await db.from("question_remixes").select(COLUMNS).eq("id", remixId).maybeSingle()
      ) as Row | null;
      return row && row.status === "ready" ? kept(row) : null;
    },

    /**
     * Takes one of the student's remixes for today, and the place to write it into. The row goes in before
     * it is counted, so a burst sent at the same moment cannot slip under a limit; one that is over is
     * taken off again. One that could not be written (`fail`) is not one of theirs, up to a few a day.
     */
    async take(
      studentId: string,
      source: { id: string; skill72: string },
      aim: Pick<Aim, "slip" | "level">,
      most: { student: number; failed: number; everyone: number },
      now: Date
    ): Promise<string | null> {
      const day = dayKey(now.getTime());
      const added = must(
        "remix start",
        await db
          .from("question_remixes")
          .insert({
            source_question_id: source.id,
            skill72: source.skill72,
            asked_by: studentId,
            day,
            slip: aim.slip,
            level: aim.level,
          })
          .select("id, seq")
          .single()
      ) as { id: string; seq: number };
      const today = () =>
        db
          .from("question_remixes")
          .select("id", { count: "exact", head: true })
          .eq("day", day)
          .lte("seq", added.seq);
      const [theirs, failed, everyone] = await Promise.all([
        today().eq("asked_by", studentId).neq("status", "failed"),
        today().eq("asked_by", studentId).eq("status", "failed"),
        today(),
      ]);
      const counts = [theirs, failed, everyone].map((r) => (r.error ? null : r.count));
      const [mine, lost, all] = counts;
      if (mine === null || lost === null || all === null) {
        await db.from("question_remixes").delete().eq("id", added.id);
        throw new Error("remixes today could not be counted");
      }
      if (mine <= most.student && lost < most.failed && all <= most.everyone) return added.id;
      await db.from("question_remixes").delete().eq("id", added.id);
      return null;
    },

    async finish(remixId: string, made: Made): Promise<void> {
      must(
        "remix kept",
        await db
          .from("question_remixes")
          .update({
            status: "ready",
            question: { ...made.remix.question, id: remixId },
            answer: { answer: made.remix.answer, alsoRight: made.remix.alsoRight },
            explanation: made.remix.explanation,
            record: made.record,
            ready_at: new Date().toISOString(),
          })
          .eq("id", remixId)
          .eq("status", "making")
      );
    },

    async fail(remixId: string): Promise<void> {
      const { error } = await db
        .from("question_remixes")
        .update({ status: "failed" })
        .eq("id", remixId)
        .eq("status", "making");
      if (error) console.error("[remix] could not mark one as failed:", error.message);
    },

    async give(studentId: string, remixId: string, sourceId: string): Promise<void> {
      must(
        "remix given",
        await db
          .from("question_remix_tries")
          .upsert(
            { student_id: studentId, remix_id: remixId, source_question_id: sourceId },
            { onConflict: "student_id,remix_id", ignoreDuplicates: true }
          )
      );
    },

    async tryOf(studentId: string, remixId: string): Promise<Try | null> {
      const row = must(
        "remix try",
        await db
          .from("question_remix_tries")
          .select("remix_id, answer, is_correct")
          .eq("student_id", studentId)
          .eq("remix_id", remixId)
          .maybeSingle()
      ) as { remix_id: string; answer: string | null; is_correct: boolean | null } | null;
      return row && { remixId: row.remix_id, answer: row.answer, correct: row.is_correct };
    },

    /** The first answer stands: a second one, from another tab, changes nothing. */
    async answer(studentId: string, remixId: string, answer: string, correct: boolean) {
      must(
        "remix answer",
        await db
          .from("question_remix_tries")
          .update({ answer, is_correct: correct, answered_at: new Date().toISOString() })
          .eq("student_id", studentId)
          .eq("remix_id", remixId)
          .is("answer", null)
      );
    },

    /** The student says something is wrong with it: nobody else is given it. */
    async pull(studentId: string, remixId: string, problem: string): Promise<void> {
      const noted = must(
        "remix problem",
        await db
          .from("question_remix_tries")
          .update({ problem })
          .eq("student_id", studentId)
          .eq("remix_id", remixId)
          .select("remix_id")
      ) as unknown[];
      if (!noted.length) return;
      must(
        "remix pulled",
        await db.from("question_remixes").update({ status: "pulled" }).eq("id", remixId)
      );
    },
  };
}
export type RemixStore = ReturnType<typeof remixStore>;
