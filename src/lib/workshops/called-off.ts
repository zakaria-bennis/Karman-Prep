import "server-only";
// Tells every student who saved a spot that a workshop is called off, once each. Never throws: the workshop is
// already off when this runs. An email the provider refuses gives its claim back, and the hourly job
// (/api/cron/trial-reminders) tries it again until the workshop would have ended.
import { adb } from "@/lib/admin/portal/db";
import { claimOnce, releaseClaim } from "@/lib/billing/alerts";
import { sendMail } from "@/lib/mail/send";
import { workshopOff } from "@/lib/mail/student";
import { appUrl } from "@/lib/reserve/notify";
import { safeTimeZone } from "@/lib/student/calendar";
import { allPages } from "@/lib/tutor-portal/paged";

/** Its day where the student is. */
const dayOf = (iso: string, zone: string | null) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: safeTimeZone(zone),
    weekday: "long",
    month: "long",
    day: "numeric",
  });

const SOURCE = "workshop-email";
type User = { id: string; email: string | null; time_zone: string | null };
type Event = { title: string; starts_at: string; cancelled_at: string | null };

export async function tellCalledOff(eventId: string): Promise<number> {
  try {
    const db = adb();
    const [event, saved, next] = await Promise.all([
      db
        .from("live_events")
        .select("title, starts_at, cancelled_at")
        .eq("id", eventId)
        .maybeSingle(),
      allPages<{ user_id: string }>(
        (from, to) =>
          db
            .from("live_event_rsvps")
            .select("user_id")
            .eq("event_id", eventId)
            .order("user_id")
            .range(from, to),
        { strict: true }
      ),
      db
        .from("live_events")
        .select("starts_at")
        .eq("kind", "workshop")
        .is("cancelled_at", null)
        .neq("id", eventId)
        .gt("starts_at", new Date().toISOString())
        .order("starts_at")
        .limit(1)
        .maybeSingle(),
    ]);
    if (event.error) throw new Error(event.error.message);
    const e = event.data as Event | null;
    // put back in the meantime: nobody is told it is off
    if (!e?.cancelled_at) return 0;
    const ids = saved.map((r) => r.user_id);
    const after = (next.data as { starts_at: string } | null)?.starts_at;
    let sent = 0;
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await db
        .from("users")
        .select("id, email, time_zone")
        .in("id", ids.slice(i, i + 200));
      if (error) throw new Error(error.message);
      for (const u of (data ?? []) as User[]) {
        if (!u.email) continue;
        // the moment it was called off is in the key: called off, put back and off again, they hear again
        const key = `workshop-off:${eventId}:${e.cancelled_at}:${u.id}`;
        if (!(await claimOnce(key, "workshop-off", undefined, SOURCE))) continue;
        const mail = workshopOff({
          title: e.title,
          day: dayOf(e.starts_at, u.time_zone),
          next: after ? dayOf(after, u.time_zone) : null,
          url: `${appUrl()}/dashboard/student?page=library`,
        });
        const ok = await sendMail(u.email, mail, { once: key }).catch((err) => {
          console.error("[workshops] a called-off email was not sent", err);
          return false;
        });
        if (ok) sent += 1;
        else await releaseClaim(key, SOURCE);
      }
    }
    return sent;
  } catch (e) {
    console.error("[workshops] the called-off emails were not sent", e);
    return 0;
  }
}

/** Every called-off workshop still ahead or on now: anyone not told yet is told. Never throws. */
export async function tellAllCalledOff(): Promise<number> {
  const { data, error } = await adb()
    .from("live_events")
    .select("id")
    .eq("kind", "workshop")
    .not("cancelled_at", "is", null)
    .gt("ends_at", new Date().toISOString())
    .limit(100);
  if (error) {
    console.error("[workshops] the called-off workshops were not read", error.message);
    return 0;
  }
  let sent = 0;
  for (const { id } of (data ?? []) as { id: string }[]) sent += await tellCalledOff(id);
  return sent;
}
