// Connecting and disconnecting a tutor's calendar, and what the portal shows of it. Server only; the caller has
// been checked.
import "server-only";
import { after } from "next/server";
import type { TutorCalendar } from "@/lib/tutor-portal/types";
import type { TutorCaller } from "@/lib/tutor-portal/access";
import { offeredCalendars, sealTokens, type CalendarProvider, type Tokens } from "./sign-in";
import { calendarDb, calendarStore } from "./store";
import { syncTutorCalendar } from "./sync";

type Live = {
  id: string;
  provider: CalendarProvider;
  account_email: string | null;
  calendar_id: string | null;
  state: "on" | "again";
  why: "refused" | "deleted" | null;
  tries: number;
};

async function liveOf(tutorUserId: string): Promise<Live | null> {
  const { data, error } = await calendarDb()
    .from("tutor_calendars")
    .select("id, provider, account_email, calendar_id, state, why, tries")
    .eq("tutor_user_id", tutorUserId)
    .neq("state", "leaving")
    .maybeSingle();
  if (error) throw new Error(`tutor calendar: ${error.message}`);
  return data as Live | null;
}

/** What Account and Schedule show; null while no calendar is set up here, or when it could not be read. */
export async function tutorCalendar(
  caller: Pick<TutorCaller, "userId" | "kind">
): Promise<TutorCalendar | null> {
  const offered = offeredCalendars();
  if (caller.kind !== "affiliate" || offered.length === 0) return null;
  try {
    const live = await liveOf(caller.userId);
    return {
      offered,
      linked: live && {
        provider: live.provider,
        account: live.account_email,
        state: live.state === "on" ? (live.tries >= 3 ? "late" : "on") : (live.why ?? "refused"),
      },
    };
  } catch {
    return null;
  }
}

/** Keeps a new connection. The same account again carries on with its Karman calendar; another one starts anew
 *  and the first is taken out. */
export async function connectCalendar(
  tutorUserId: string,
  provider: CalendarProvider,
  tokens: Tokens,
  account: string | null
): Promise<boolean> {
  const token_enc = sealTokens(tokens);
  if (!token_enc) return false;
  const db = calendarDb();
  const now = new Date().toISOString();
  const live = await liveOf(tutorUserId);
  const same =
    live?.provider === provider &&
    !!account &&
    live.account_email?.toLowerCase() === account.toLowerCase() &&
    live.why !== "deleted";
  if (same) {
    const { data, error } = await db
      .from("tutor_calendars")
      .update({ token_enc, state: "on", why: null, sync_at: now, tries: 0 })
      .eq("id", live.id)
      .neq("state", "leaving")
      .select("id");
    return !error && (data ?? []).length > 0;
  }
  if (live) await calendarStore.leave(tutorUserId);
  const { error } = await db
    .from("tutor_calendars")
    .insert({ tutor_user_id: tutorUserId, provider, account_email: account, token_enc });
  return !error;
}

/** Takes the calendar out in the background. Also when a tutor's account is deleted. */
export async function disconnectCalendar(tutorUserId: string): Promise<void> {
  if (offeredCalendars().length === 0) return;
  await calendarStore.leave(tutorUserId);
}

/** Runs this tutor's calendar once the answer to what they did has gone out: it can neither slow nor fail it. */
export function calendarSoon(tutorUserId: string): void {
  if (offeredCalendars().length === 0) return;
  after(async () => {
    try {
      await syncTutorCalendar(tutorUserId);
    } catch (e) {
      console.error("[tutor-calendar]", e instanceof Error ? e.message : "failed");
    }
  });
}
