import "server-only";
/*
 * The email to everyone with a spot when a workshop is called off: one each, once. Sent as the admin
 * calls it off (src/app/admin/workshops/actions.ts); the hourly job (/api/cron/trial-reminders) sends
 * any that failed again, until the workshop would have ended.
 *
 * Who was told is kept in session_reminder_log, one row a person and a workshop's start, under
 * "called-off:<id>" (the day-before reminder's own rows are "event:<id>"). The row is taken before the
 * email goes, so two runs at once never both write to someone; only a send the provider refused is tried
 * again. A workshop put back and called off a second time does not write to the same people twice.
 */
import { appUrl } from "@/lib/billing-portal/stripe";
import { readAll } from "@/lib/db/read-all";
import { safeTimeZone } from "@/lib/daily-ten/day";
import { sendMail } from "@/lib/mail/send";
import { workshopOff } from "@/lib/mail/student";
import { untypedAdmin } from "@/lib/school/db";

type Off = { id: string; title: string; starts_at: string };
type Spot = {
  event_id: string;
  user: { id: string; email: string | null; time_zone: string | null } | null;
};
type Told = { user_id: string; item: string; starts_at: string; status: string };

/** Emails in one run, a few database calls each. */
export const BATCH = 150;
const LOG = "session_reminder_log";
const itemOf = (event: Off) => `called-off:${event.id}`;
/** "January 3", where the reader is. */
const dayOf = (iso: string, zone: string | null) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: safeTimeZone(zone),
  });

/** True when this email is ours to send: nobody was told yet, or the last try was refused. */
async function claim(userId: string, event: Off): Promise<boolean> {
  const db = untypedAdmin();
  const row = { user_id: userId, item: itemOf(event), starts_at: event.starts_at };
  const first = await db
    .from(LOG)
    .upsert(row, { onConflict: "user_id,item,starts_at", ignoreDuplicates: true })
    .select("user_id");
  if (first.error) throw new Error(first.error.message);
  if ((first.data ?? []).length > 0) return true;
  const again = await db
    .from(LOG)
    .update({ status: "sending" })
    .eq("user_id", userId)
    .eq("item", row.item)
    .eq("starts_at", row.starts_at)
    .eq("status", "failed")
    .select("user_id");
  if (again.error) throw new Error(again.error.message);
  return (again.data ?? []).length > 0;
}

async function mark(userId: string, event: Off, status: "sent" | "failed") {
  const { error } = await untypedAdmin()
    .from(LOG)
    .update({ status })
    .eq("user_id", userId)
    .eq("item", itemOf(event))
    .eq("starts_at", event.starts_at);
  if (error) console.error("[workshops] an email's outcome was not kept:", error.message);
}

/** Tells everyone with a spot in a called-off workshop that is not over yet: this one, or all of them.
 *  Never throws. */
export async function tellCalledOff({
  eventId,
  now = new Date(),
}: { eventId?: string; now?: Date } = {}): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  try {
    const db = untypedAdmin();
    const ahead = await readAll<Off & { cancelled_at: string | null }>((a, b) =>
      db
        .from("live_events")
        .select("id, title, starts_at, cancelled_at")
        .eq("kind", "workshop")
        .gt("ends_at", now.toISOString())
        .order("starts_at")
        .order("id")
        .range(a, b)
    );
    const off = ahead.filter((e) => e.cancelled_at && (!eventId || e.id === eventId));
    if (off.length === 0) return result;
    const [spots, log] = await Promise.all([
      readAll<Spot>((a, b) =>
        db
          .from("live_event_rsvps")
          .select("event_id, user:users!live_event_rsvps_user_id_fkey (id, email, time_zone)")
          .in(
            "event_id",
            off.map((e) => e.id)
          )
          .order("event_id")
          .order("user_id")
          .range(a, b)
          .returns<Spot[]>()
      ),
      readAll<Told>((a, b) =>
        db
          .from(LOG)
          .select("user_id, item, starts_at, status")
          .in("item", off.map(itemOf))
          .order("user_id")
          .order("item")
          .order("starts_at")
          .range(a, b)
      ),
    ]);
    const key = (user: string, item: string, at: string) => `${user} ${item} ${Date.parse(at)}`;
    const told = new Set(
      log.filter((r) => r.status !== "failed").map((r) => key(r.user_id, r.item, r.starts_at))
    );
    const due = off
      .flatMap((event) =>
        spots.flatMap(({ event_id, user }) =>
          event_id === event.id &&
          user?.email &&
          !told.has(key(user.id, itemOf(event), event.starts_at))
            ? [{ event, user, email: user.email }]
            : []
        )
      )
      .slice(0, BATCH);
    for (const { event, user, email } of due) {
      const next = ahead.find((e) => !e.cancelled_at && e.starts_at > event.starts_at);
      let mine = false;
      try {
        mine = await claim(user.id, event);
        if (!mine) continue;
        const mail = workshopOff({
          title: event.title,
          day: dayOf(event.starts_at, user.time_zone),
          next: next ? dayOf(next.starts_at, user.time_zone) : null,
          url: `${appUrl()}/dashboard/student?page=schedule`,
        });
        if (!(await sendMail(email, mail, { once: `${itemOf(event)}:${user.id}` })))
          throw new Error("email is off");
      } catch (error) {
        result.failed += 1;
        console.error("[workshops] a called-off email failed:", String(error));
        if (mine) await mark(user.id, event, "failed");
        continue;
      }
      result.sent += 1;
      await mark(user.id, event, "sent");
    }
  } catch (error) {
    console.error("[workshops] telling people a workshop is off failed:", error);
  }
  return result;
}
