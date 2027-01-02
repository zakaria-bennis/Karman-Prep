// What a tutor's students wait for: questions they flagged, and SAT dates that wait for a yes to keep Pro open.
import "server-only";
import type { SupabaseClient as Db } from "@supabase/supabase-js";
import { dateAsks } from "@/lib/student/keep-pro-open";
import { createAdminClient } from "@/lib/supabase/server";
import { chunks, rows } from "./paged";
import type { FlaggedQuestion, ProAsk, RosterStudent } from "./types";

const db = () => createAdminClient() as unknown as Db;

export async function openFlags(roster: RosterStudent[]): Promise<FlaggedQuestion[]> {
  if (roster.length === 0) return [];
  const byClerk = new Map(roster.map((s) => [s.clerkId, s.id]));
  // the newest hundred of each part hold the newest hundred of them all
  const parts = await Promise.all(
    chunks([...byClerk.keys()]).map((some) =>
      rows<{
        id: string;
        question_id: string;
        student_id: string;
        flag_note: string | null;
        created_at: string;
      }>(
        db()
          .from("flagged_questions")
          .select("id, question_id, student_id, flag_note, created_at")
          .in("student_id", some)
          .eq("resolved", false)
          .neq("node_id", "problem-report")
          .order("created_at", { ascending: false })
          .limit(100)
      )
    )
  );
  const flags = parts
    .flat()
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 100);
  return flags.map((f) => ({
    id: f.id,
    questionId: f.question_id,
    studentId: byClerk.get(f.student_id) ?? "",
    note: f.flag_note,
    at: f.created_at,
  }));
}

/** Their students whose SAT date waits for a yes to keep Pro open. */
export async function proAsksOf(roster: RosterStudent[], nowMs: number): Promise<ProAsk[]> {
  try {
    const asks = await dateAsks(
      roster.map((s) => s.clerkId),
      new Date(nowMs)
    );
    return asks.map(({ userId, date, until, over, hours }) => ({
      studentId: userId,
      date,
      until,
      over,
      hours,
    }));
  } catch (e) {
    console.error("[tutor portal] the SAT dates waiting for a yes could not be read:", e);
    return [];
  }
}
