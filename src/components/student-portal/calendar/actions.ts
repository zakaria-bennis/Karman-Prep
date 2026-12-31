"use server";

/*
 * Saving or giving up a spot in a workshop.
 * The plan is checked on the server; admins previewing a student can't save spots for them.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadStudentContext } from "@/lib/student/context";
import { workshopJoin } from "@/lib/student/calendar";
import { canUse } from "@/lib/student/plan-gate";
import { createAdminClient } from "@/lib/supabase/server";

const spotInput = z.object({ eventId: z.string().uuid(), save: z.boolean() }).strict();

/** `joinUrl` comes with a saved spot, so a page left open can join when it is time. */
export type SpotResult =
  | { ok: true; saved: boolean; joinUrl: string | null }
  | { ok: false; message: string };

export async function actionSetEventSpot(raw: unknown): Promise<SpotResult> {
  const parsed = spotInput.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "That workshop couldn’t be found." };
  const { eventId, save } = parsed.data;

  const ctx = await loadStudentContext();
  if (ctx.isImpersonating) {
    return { ok: false, message: "You’re previewing this student, so spots can’t be saved." };
  }
  if (!canUse(ctx.plan, "live:workshops")) {
    return { ok: false, message: "Workshops come with Pro, the Cohort and Private." };
  }

  // live_events is newer than the generated database types, so this client is untyped.
  const db = createAdminClient() as unknown as SupabaseClient;
  const { data: event, error } = await db
    .from("live_events")
    .select("id, ends_at, cancelled_at, join_url")
    .eq("id", eventId)
    .eq("kind", "workshop")
    .maybeSingle();
  const row = event as {
    id: string;
    ends_at: string;
    cancelled_at: string | null;
    join_url: string | null;
  } | null;
  if (error || !row) return { ok: false, message: "That workshop couldn’t be found." };
  if (row.cancelled_at || Date.parse(row.ends_at) < Date.now()) {
    return { ok: false, message: "This one has ended or was called off." };
  }

  if (!save) {
    const { error: delError } = await db
      .from("live_event_rsvps")
      .delete()
      .eq("event_id", eventId)
      .eq("user_id", ctx.userId)
      // one they joined may have made up a class, so it stays theirs
      .is("joined_at", null);
    if (delError) return { ok: false, message: "That didn’t save. Try again." };
    revalidatePath("/dashboard/student?page=schedule");
    return { ok: true, saved: false, joinUrl: null };
  }

  // counted and saved in one step in the database, so the last seat goes to one student
  // (live_event_save_spot, migration 20261222208000)
  const { data: spot, error: saveError } = await db.rpc("live_event_save_spot", {
    p_event: eventId,
    p_user: ctx.userId,
  });
  if (saveError) return { ok: false, message: "That didn’t save. Try again." };
  if (spot === "full") return { ok: false, message: "This one is full." };
  if (spot !== "saved") return { ok: false, message: "This one has ended or was called off." };
  revalidatePath("/dashboard/student?page=schedule");
  return { ok: true, saved: true, joinUrl: workshopJoin(eventId, row.join_url) };
}
