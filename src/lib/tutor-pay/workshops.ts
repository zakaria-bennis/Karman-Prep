// Pay for workshops, by the rules of a class (./class-rules.ts; founder, 2027-01-01: "The usual hourly rate, like a
// class"). A workshop is paid once its tutor says it was held (sayHeld, on their Pay page): who led it and its planned time are fixed at
// that moment, so changing the workshop afterwards changes no pay. The pay is a sessions row of its own, made then or
// by the hourly look, and from there it is paid as a Private session is. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll, readByIds } from "@/lib/db/read-all";
import { createAdminClient } from "@/lib/supabase/server";
import { classMoney, classPayOf, NO_CLASS_PAY, type NoClassPay } from "./class-rules";
import { classesFrom, type UnpaidClass } from "./classes";
import { workshopName } from "./rules";
import { tutorsThen } from "./tutors-then";

const db = () => createAdminClient() as unknown as SupabaseClient;
/** Postgres: a unique key refused it. */
const TAKEN = "23505";
/** The tutor's Pay page goes back as far (tutor-portal/load.ts). */
const SHOWN_MS = 98 * 86_400_000;

type Event = {
  id: string;
  title: string;
  host_user_id: string | null;
  starts_at: string;
  ends_at: string;
  cancelled_at: string | null;
};
const EVENT = "id, title, host_user_id, starts_at, ends_at, cancelled_at";
type Held = { event_id: string; led_by_user_id: string; starts_at: string; ends_at: string };
const HELD = "event_id, led_by_user_id, starts_at, ends_at";

/** For the admin, where a workshop's reason is not a class's. */
const NO_WORKSHOP_PAY: Partial<Record<NoClassPay, string>> = {
  before: "Held before workshop pay began",
  unmarked: "Nobody said it was held",
  admin: "Led by an admin",
  not_ours: "Not led by a Karman tutor",
};

/** Says that a workshop was held, and makes its pay. Only whoever leads it, once it is over. Saying it again changes
 *  nothing. Answers null, or why not, in words for the person who pressed. Throws when it could not be saved. */
export async function sayHeld(
  userId: string,
  eventId: string,
  now = Date.now()
): Promise<string | null> {
  const d = db();
  const { data, error } = await d
    .from("live_events")
    .select(EVENT)
    .eq("id", eventId)
    .eq("kind", "workshop")
    .maybeSingle<Event>();
  if (error) throw new Error(error.message);
  if (data?.host_user_id !== userId) return "That workshop isn't yours.";
  if (data.cancelled_at) return "That workshop was called off.";
  if (Date.parse(data.ends_at) > now) return "That workshop isn't over yet.";
  const { error: unsaved } = await d.from("workshop_held").insert({
    event_id: data.id,
    held_at: new Date(now).toISOString(),
    held_by_user_id: userId,
    led_by_user_id: userId,
    starts_at: data.starts_at,
    ends_at: data.ends_at,
  });
  if (unsaved && unsaved.code !== TAKEN) throw new Error(unsaved.message);
  await payWorkshopsHour([data.id], now);
  return null;
}

/** Each workshop with whether it is paid, whoever led it, its time and its rate. Throws when it cannot be read. */
async function judged(events: readonly Event[], held: ReadonlyMap<string, Held>, now: number) {
  const all = events.map((e) => {
    const h = held.get(e.id);
    return {
      e,
      marked: !!h,
      by: h ? h.led_by_user_id : e.host_user_id,
      start: h?.starts_at ?? e.starts_at,
      end: h?.ends_at ?? e.ends_at,
    };
  });
  const [from, then] = await Promise.all([
    classesFrom(),
    tutorsThen(all.flatMap((w) => w.by ?? [])),
  ]);
  return all.map((w) => {
    const tutor = then(w.by ?? "", w.start);
    const status = w.e.cancelled_at ? "cancelled" : "completed";
    const { start, end, marked } = w;
    return {
      ...w,
      rate: tutor.rate,
      verdict: classPayOf({ ...tutor, status, start, end, marked, from }, now),
    };
  });
}

const heldOf = async (ids: readonly string[]) =>
  new Map(
    (
      await readByIds(ids, async (some) => {
        const { data, error } = await db().from("workshop_held").select(HELD).in("event_id", some);
        if (error) throw error;
        return data as Held[];
      })
    ).map((h) => [h.event_id, h])
  );

/** Who led each of these that was said to be held, by the workshop's id. Throws when it cannot be read. */
export const heldBy = async (ids: readonly string[]) =>
  new Map([...(await heldOf(ids))].map(([id, h]) => [id, h.led_by_user_id]));

/** Which of these have their pay record. */
const paidOf = async (ids: readonly string[]) =>
  new Set(
    (
      await readByIds(ids, async (some) => {
        const { data, error } = await db()
          .from("sessions")
          .select("workshop_id")
          .in("workshop_id", some);
        if (error) throw error;
        return data as { workshop_id: string }[];
      })
    ).map((s) => s.workshop_id)
  );

/** The workshops said to be held that have no pay record: all, or one person's. */
async function heldUnpaid(of: { ids?: readonly string[]; ledBy?: string }, from: string) {
  const all = await readAll<Held>((a, b) => {
    let q = db().from("workshop_held").select(HELD).gte("starts_at", from);
    if (of.ids) q = q.in("event_id", [...of.ids]);
    if (of.ledBy) q = q.eq("led_by_user_id", of.ledBy);
    return q.order("event_id").range(a, b).returns<Held[]>();
  });
  const paid = await paidOf(all.map((h) => h.event_id));
  const held = new Map(all.filter((h) => !paid.has(h.event_id)).map((h) => [h.event_id, h]));
  const events = await readByIds([...held.keys()], async (some) => {
    const { data, error } = await db().from("live_events").select(EVENT).in("id", some);
    if (error) throw error;
    return data as Event[];
  });
  return { held, events };
}

/** Makes the pay of every workshop that was held and has none: these ones, or all of them. Asking again is safe.
 *  Answers how many were made. Throws when they could not be read; one that fails leaves the others. */
export async function payWorkshops(ids?: readonly string[], now = Date.now()): Promise<number> {
  const from = await classesFrom();
  if (!from) throw new Error("when workshop pay begins could not be read");
  const { held, events } = await heldUnpaid({ ids }, from);
  if (!events.length) return 0;
  let made = 0;
  for (const w of await judged(events, held, now)) {
    if (w.verdict !== "pay" || w.rate === null || !w.by) continue;
    const pay = classMoney((Date.parse(w.end) - Date.parse(w.start)) / 60_000, w.rate);
    const { error } = await db().from("sessions").insert({
      tutor_id: w.by,
      workshop_id: w.e.id,
      scheduled_start: w.start,
      scheduled_end: w.end,
      status: "completed",
      tutor_hours: pay.hours,
      payout_amount: pay.amount,
      payout_status: "pending",
    });
    // the second of two at once finds the record made (sessions_workshop_paid_once)
    if (!error) made++;
    else if (error.code !== TAKEN)
      console.error("[tutor-pay] a workshop was not paid:", error.message);
  }
  return made;
}

/** The hourly look. Never throws. */
export async function payWorkshopsHour(ids?: readonly string[], now = Date.now()): Promise<number> {
  try {
    return await payWorkshops(ids, now);
  } catch (e) {
    console.error("[tutor-pay] the workshops held were not read:", (e as Error).message);
    return 0;
  }
}

/** Every workshop of these days that is over and has no pay, with the reason, the newest first. Throws when it cannot
 *  be read. */
export async function unpaidWorkshops(since: string, now = Date.now()): Promise<UnpaidClass[]> {
  const events = await readAll<Event>((a, b) =>
    db()
      .from("live_events")
      .select(EVENT)
      .eq("kind", "workshop")
      .gte("starts_at", since)
      .lte("ends_at", new Date(now).toISOString())
      .order("starts_at", { ascending: false })
      .order("id")
      .range(a, b)
      .returns<Event[]>()
  );
  const ids = events.map((e) => e.id);
  const [held, paid] = await Promise.all([heldOf(ids), paidOf(ids)]);
  const without = await judged(
    events.filter((e) => !paid.has(e.id)),
    held,
    now
  );
  return without.map(({ e, by, start, marked, verdict }) => ({
    id: e.id,
    name: workshopName(e.title),
    tutorId: by ?? "",
    at: start,
    // who led it can still be put right there
    ...(!marked && verdict !== "called_off" && { href: `/admin/workshops?open=${e.id}` }),
    why:
      verdict === "pay" || !verdict
        ? "In pay within the hour"
        : !by && verdict === "not_ours"
          ? "Nobody was set to lead it"
          : (NO_WORKSHOP_PAY[verdict] ?? NO_CLASS_PAY[verdict]),
  }));
}

/** The workshops this tutor led that are over and have no pay record yet, for their Pay page: one nobody said was held
 *  ("unmarked") is theirs to say. Never throws: a page that can't read them is shown without them. */
export async function ledUnpaid(tutorId: string, now = Date.now()) {
  try {
    const from = await classesFrom();
    if (!from) return [];
    const [said, led] = await Promise.all([
      heldUnpaid({ ledBy: tutorId }, from),
      readAll<Event>((a, b) =>
        db()
          .from("live_events")
          .select(EVENT)
          .eq("kind", "workshop")
          .eq("host_user_id", tutorId)
          .is("cancelled_at", null)
          .gte("starts_at", from)
          .gte("starts_at", new Date(now - SHOWN_MS).toISOString())
          .lte("ends_at", new Date(now).toISOString())
          .order("id")
          .range(a, b)
          .returns<Event[]>()
      ),
    ]);
    const heard = await heldOf(led.map((e) => e.id));
    const events = [...said.events, ...led.filter((e) => !heard.has(e.id))];
    return (await judged(events, said.held, now)).map(({ e, start, end, verdict }) => ({
      id: e.id,
      kind: "class" as const,
      workshop: true,
      sessionId: null,
      who: workshopName(e.title),
      start,
      end,
      minutes: (Date.parse(end) - Date.parse(start)) / 60_000,
      status: e.cancelled_at ? "cancelled" : "completed",
      noteSent: false,
      classPay: verdict,
    }));
  } catch (e) {
    console.error("[tutor-pay] a tutor's workshops were not read:", (e as Error).message);
    return [];
  }
}
