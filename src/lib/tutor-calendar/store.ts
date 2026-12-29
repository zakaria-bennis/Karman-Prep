// The database side of a tutor's calendar (tutor_calendars, tutor_calendar_events). Server only. Every failed
// read throws: a session that could not be read must never look like one that was canceled.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { affiliateAccess } from "@/lib/tutor-affiliate/rules";
import { LOOK_BACK_MS, type KeptEvent, type PlannedSession } from "./plan";
import type { CalendarProvider } from "./sign-in";

/** These tables are newer than the generated types. */
export const calendarDb = () => createAdminClient() as unknown as SupabaseClient;

/** One connection, as claimed for a run. */
export interface CalendarRow {
  id: string;
  tutor_user_id: string;
  provider: CalendarProvider;
  account_email: string | null;
  token_enc: string | null;
  calendar_id: string | null;
  state: "on" | "again" | "leaving";
  sync_at: string;
  tries: number;
  claimed_until: string;
  /** When the provider last answered. */
  checked_at?: string | null;
}

export interface Wanted {
  zone: string;
  sessions: PlannedSession[];
  students: Map<string, string | null>;
}

const PAGE = 1000;
function ok<T>(r: { data: unknown; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`tutor calendar ${what}: ${r.error.message}`);
  return r.data as T;
}

export const calendarStore = {
  async claim(tutorUserId: string | null, limit: number): Promise<CalendarRow[]> {
    const r = await calendarDb().rpc("claim_tutor_calendars", {
      p_tutor: tutorUserId,
      p_limit: limit,
    });
    return ok<CalendarRow[]>(r, "claim") ?? [];
  },

  /** Ends a run; one that a change came in during stays due. */
  async finish(row: CalendarRow, next: Date, tries: number): Promise<void> {
    const r = await calendarDb().rpc("finish_tutor_calendar", {
      p_id: row.id,
      p_claim: row.claimed_until,
      p_saw: row.sync_at,
      p_next: next.toISOString(),
      p_tries: tries,
    });
    ok(r, "finish");
  },

  async planActive(tutorUserId: string): Promise<boolean> {
    // brought in only for a run: the billing code is heavy, and every portal page loads this file
    const { planBilling } = await import("@/lib/tutor-affiliate/plan-bridge");
    return affiliateAccess(await planBilling.subscriptionFor(tutorUserId)) === "active";
  },

  async wanted(tutorUserId: string, nowMs: number): Promise<Wanted> {
    const db = calendarDb();
    const since = new Date(nowMs - LOOK_BACK_MS).toISOString();
    type Session = {
      id: string;
      student_user_id: string;
      starts_at: string;
      minutes: number;
      join_url: string | null;
    };
    const sessions: Session[] = [];
    for (let from = 0; ; from += PAGE) {
      const page = ok<Session[]>(
        await db
          .from("tutor_own_sessions")
          .select("id, student_user_id, starts_at, minutes, join_url")
          .eq("tutor_user_id", tutorUserId)
          .is("canceled_at", null)
          .gte("starts_at", since)
          .order("starts_at")
          .order("id")
          .range(from, from + PAGE - 1),
        "sessions"
      );
      sessions.push(...page);
      if (page.length < PAGE) break;
    }
    const [on, me, settings] = await Promise.all([
      db
        .from("tutor_affiliate_redemptions")
        .select("student_user_id, tutor_affiliates!inner(tutor_user_id)")
        .eq("tutor_affiliates.tutor_user_id", tutorUserId)
        .is("removed_at", null),
      db.from("users").select("time_zone").eq("id", tutorUserId).maybeSingle(),
      db.from("tutor_settings").select("zoom_link").eq("tutor_user_id", tutorUserId).maybeSingle(),
    ]);
    const ids = ok<{ student_user_id: string }[]>(on, "students").map((s) => s.student_user_id);
    const names = ids.length
      ? ok<{ id: string; first_name: string | null }[]>(
          await db.from("users").select("id, first_name").in("id", ids),
          "names"
        )
      : [];
    const link = ok<{ zoom_link: string | null } | null>(settings, "link")?.zoom_link ?? null;
    return {
      zone: ok<{ time_zone: string | null } | null>(me, "zone")?.time_zone || "America/Chicago",
      sessions: sessions.map((s) => ({
        id: s.id,
        studentId: s.student_user_id,
        start: s.starts_at,
        minutes: s.minutes,
        link: s.join_url ?? link,
      })),
      students: new Map(names.map((n) => [n.id, n.first_name?.trim().split(/\s+/)[0] || null])),
    };
  },

  async kept(rowId: string): Promise<KeptEvent[]> {
    const db = calendarDb();
    type Kept = {
      session_id: string;
      event_id: string | null;
      hash: string | null;
      starts_at: string;
    };
    const all: Kept[] = [];
    for (let from = 0; ; from += PAGE) {
      const page = ok<Kept[]>(
        await db
          .from("tutor_calendar_events")
          .select("session_id, event_id, hash, starts_at")
          .eq("calendar_row", rowId)
          .order("session_id")
          .range(from, from + PAGE - 1),
        "events"
      );
      all.push(...page);
      if (page.length < PAGE) break;
    }
    return all.map((k) => ({
      sessionId: k.session_id,
      eventId: k.event_id,
      hash: k.hash,
      start: k.starts_at,
    }));
  },

  async keep(rowId: string, events: readonly KeptEvent[]): Promise<void> {
    if (events.length === 0) return;
    const r = await calendarDb()
      .from("tutor_calendar_events")
      .upsert(
        events.map((e) => ({
          calendar_row: rowId,
          session_id: e.sessionId,
          event_id: e.eventId,
          hash: e.hash,
          starts_at: e.start,
        }))
      );
    ok(r, "keep");
  },

  async drop(rowId: string, sessionIds: readonly string[]): Promise<void> {
    // a long list goes in the address, so a hundred at a time
    for (let i = 0; i < sessionIds.length; i += 100)
      ok(
        await calendarDb()
          .from("tutor_calendar_events")
          .delete()
          .eq("calendar_row", rowId)
          .in("session_id", sessionIds.slice(i, i + 100)),
        "drop"
      );
  },

  async change(
    rowId: string,
    fields: {
      token_enc?: string | null;
      calendar_id?: string | null;
      checked_at?: string;
      sent_at?: string;
    }
  ): Promise<void> {
    ok(await calendarDb().from("tutor_calendars").update(fields).eq("id", rowId), "change");
  },

  /** The tutor has to connect again: nothing is tried until they do, and the dead tokens go. */
  async askAgain(rowId: string, why: "refused" | "deleted"): Promise<void> {
    const r = await calendarDb()
      .from("tutor_calendars")
      .update({
        state: "again",
        why,
        token_enc: null,
        sync_at: null,
        claimed_until: null,
        tries: 0,
      })
      .eq("id", rowId)
      .eq("state", "on");
    ok(r, "again");
  },

  /** Disconnected: its calendar and tokens are removed by the next run. One with no tokens left just goes. */
  async leave(tutorUserId: string): Promise<void> {
    const mine = () => calendarDb().from("tutor_calendars");
    const gone = await mine().delete().eq("tutor_user_id", tutorUserId).eq("state", "again");
    ok(gone, "leave");
    const left = await mine()
      .update({ state: "leaving", sync_at: new Date().toISOString(), tries: 0 })
      .eq("tutor_user_id", tutorUserId)
      .eq("state", "on");
    ok(left, "leave");
  },

  async remove(rowId: string): Promise<void> {
    ok(await calendarDb().from("tutor_calendars").delete().eq("id", rowId), "remove");
  },

  /** Whether the tutor has connected this same account anew: giving the old permission back at Google would
   *  end the new one too. */
  async sameAccountLive(row: CalendarRow): Promise<boolean> {
    const live = ok<{ account_email: string | null }[]>(
      await calendarDb()
        .from("tutor_calendars")
        .select("account_email")
        .eq("provider", row.provider)
        .eq("state", "on")
        .neq("id", row.id)
        .eq("account_email", row.account_email ?? "")
        .limit(1),
      "same account"
    );
    return live.length > 0;
  },
};
export type CalendarStore = typeof calendarStore;
