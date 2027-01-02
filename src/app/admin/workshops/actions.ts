"use server";

// Workshops: change one (topic, who teaches it, Zoom link), add an extra one, call one off, put it back, and
// paste the recording afterwards. Zod first, then the real admin role; each change writes one line to
// the founder's log (admin_activity). Only live_events is written. Calling one off emails the students who saved a
// spot (lib/workshops/called-off.ts); nothing else here emails anyone.
// Nothing is revalidated here: these pages are read fresh every time, and the screen that pressed asks
// for them again itself. Doing it here would hold the answer until the whole page was drawn.
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { logAdmin } from "@/lib/admin/portal/activity";
import { adb } from "@/lib/admin/portal/db";
import { mustBeFree, Refused } from "@/lib/admin/portal/class-fit";
import { centralMoment, linkIn } from "@/lib/admin/portal/workshop-rules";
import { hostsList } from "@/lib/admin/portal/workshops";
import { yearOf } from "@/lib/admin/portal/year";
import { later } from "@/lib/reserve/notify";
import { tellCalledOff } from "@/lib/workshops/called-off";
import { weeklyWorkshops } from "@/lib/workshops/weekly";

export type WorkshopResult = { ok: true; message: string } | { ok: false; error: string };

async function run<S extends z.ZodType>(
  schema: S,
  input: unknown,
  work: (v: z.output<S>, admin: AdminUser) => Promise<string>
): Promise<WorkshopResult> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const admin = await requireAdmin();
    const message = await work(v.data, admin);
    return { ok: true, message };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof Refused) return { ok: false, error: err.message };
    console.error("[admin/workshops]", err);
    return { ok: false, error: "That did not go through. Nothing was changed." };
  }
}

const topic = z
  .string()
  .trim()
  .min(1, "Write the topic.")
  .max(140, "Keep the topic under 140 letters.");
/** Empty for none; otherwise the link inside whatever was pasted. */
const link = z
  .string()
  .max(4000, "That is too long to be a link.")
  .transform((s, ctx) => {
    if (!s.trim()) return null;
    const found = linkIn(s);
    if (!found)
      ctx.addIssue({
        code: "custom",
        message: "That does not look like a Zoom link. It starts with https.",
      });
    return found;
  });
const teacher = z.string().uuid("Choose who teaches it.");
/** A workshop that is on the calendar, or a coming Sunday the daily job has not written yet. */
const which = z.union([
  z.object({ id: z.string().uuid() }),
  z.object({ key: z.string().regex(/^weekly-\d{4}-\d{2}-\d{2}$/) }),
]);

type Found = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  host_user_id: string | null;
  cancelled_at: string | null;
};

const dayWords = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    ...yearOf(iso),
  });

async function find(w: z.infer<typeof which>): Promise<Found> {
  const db = adb();
  if ("key" in w) {
    const planned = weeklyWorkshops(Date.now()).find((p) => p.key === w.key);
    if (!planned) throw new Refused("That Sunday is not coming up.");
    // the same write as the daily job's: one that is there already is left as it is
    const { error } = await db.from("live_events").upsert(
      {
        series_key: planned.key,
        kind: "workshop",
        title: planned.title,
        starts_at: planned.startsAt,
        ends_at: planned.endsAt,
      },
      { onConflict: "series_key", ignoreDuplicates: true }
    );
    if (error) throw new Error(error.message);
  }
  const { data, error } = await db
    .from("live_events")
    .select("id, title, starts_at, ends_at, host_user_id, cancelled_at")
    .eq("kind", "workshop")
    .eq("key" in w ? "series_key" : "id", "key" in w ? w.key : w.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Refused("That workshop was not found.");
  return data as Found;
}

async function mustHost(id: string | null) {
  if (id && !(await hostsList()).some((h) => h.id === id))
    throw new Refused("Only a tutor or an admin can teach one.");
}

const ahead = (w: Found) => Date.parse(w.ends_at) > Date.now();
const when = (w: Found) => [{ start: w.starts_at, end: w.ends_at }];

async function change(id: string, to: Record<string, unknown>) {
  const { error } = await adb()
    .from("live_events")
    .update({ ...to, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

const saveInput = z.object({
  which,
  title: topic.optional(),
  hostId: teacher.nullable().optional(),
  joinUrl: link.optional(),
});

/** The topic, who teaches it, and the Zoom link. Only what is sent changes: the form sends what he changed in it, so two
 *  windows never put back what the other one saved. */
export async function saveWorkshop(input: unknown): Promise<WorkshopResult> {
  return run(saveInput, input, async (v, admin) => {
    await mustHost(v.hostId ?? null);
    const w = await find(v.which);
    if (v.hostId && v.hostId !== w.host_user_id && !w.cancelled_at && ahead(w))
      await mustBeFree(v.hostId, when(w), [w.id]);
    await change(w.id, {
      ...(v.title !== undefined && { title: v.title }),
      ...(v.hostId !== undefined && { host_user_id: v.hostId }),
      ...(v.joinUrl !== undefined && { join_url: v.joinUrl }),
    });
    await logAdmin(
      admin,
      "workshop saved",
      `workshop:${w.id}`,
      `Saved ${v.title ?? w.title}, ${dayWords(w.starts_at)}`
    );
    return "Saved.";
  });
}

const addInput = z.object({
  title: topic,
  day: z.iso.date("Pick the day."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Pick the time."),
  minutes: z.number().int().min(15, "At least 15 minutes.").max(240, "At most 4 hours."),
  hostId: teacher,
  joinUrl: link,
});

/** An extra workshop, on any day, with whoever teaches it. Its time is Central, like the Sundays'. */
export async function addWorkshop(input: unknown): Promise<WorkshopResult> {
  return run(addInput, input, async (v, admin) => {
    await mustHost(v.hostId);
    const at = centralMoment(v.day, v.time);
    if (at === null) throw new Refused("Pick the day and the time.");
    if (at <= Date.now()) throw new Refused("That time has passed.");
    const startsAt = new Date(at).toISOString();
    const endsAt = new Date(at + v.minutes * 60_000).toISOString();
    await mustBeFree(v.hostId, [{ start: startsAt, end: endsAt }]);
    const { data, error } = await adb()
      .from("live_events")
      .insert({
        kind: "workshop",
        title: v.title,
        host_user_id: v.hostId,
        join_url: v.joinUrl,
        starts_at: startsAt,
        ends_at: endsAt,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await logAdmin(
      admin,
      "workshop added",
      `workshop:${(data as { id: string }).id}`,
      `Added ${v.title}, ${dayWords(startsAt)}`
    );
    return `Added for ${dayWords(startsAt)}.`;
  });
}

const offInput = z.object({ which, off: z.boolean() });

/** Off or on; false when it was that already. */
async function turn(id: string, off: boolean): Promise<boolean> {
  const now = new Date().toISOString();
  const q = adb()
    .from("live_events")
    .update({ cancelled_at: off ? now : null, updated_at: now })
    .eq("id", id);
  const { data, error } = await (
    off ? q.is("cancelled_at", null) : q.not("cancelled_at", "is", null)
  ).select("id");
  if (error) throw new Error(error.message);
  return !!data?.length;
}

/** Calls one off (it leaves every student's calendar, and those who saved a spot are emailed) or puts it back.
 *  The sign-ups are kept. */
export async function callOffWorkshop(input: unknown): Promise<WorkshopResult> {
  return run(offInput, input, async (v, admin) => {
    const w = await find(v.which);
    if (!ahead(w)) throw new Refused("That one is already over.");
    // their hour may have gone to a class since it was called off
    if (!v.off && w.cancelled_at && w.host_user_id)
      await mustBeFree(w.host_user_id, when(w), [w.id]);
    if (!(await turn(w.id, v.off)))
      // pressed twice, or in another tab: it is so already, and nobody is told again
      return v.off ? "Called off already." : "On the calendar already.";
    await logAdmin(
      admin,
      v.off ? "workshop called off" : "workshop put back",
      `workshop:${w.id}`,
      `${v.off ? "Called off" : "Put back"} ${w.title}, ${dayWords(w.starts_at)}`
    );
    if (v.off) later(() => tellCalledOff(w.id));
    return v.off
      ? "Called off. Everyone who saved a spot is being emailed."
      : "Back on the calendar. Nobody is emailed about that.";
  });
}

const recordingInput = z.object({ id: z.string().uuid(), recordingUrl: link });

/** The recording, once it is over. It is kept here: no student screen shows recordings yet. */
export async function saveRecording(input: unknown): Promise<WorkshopResult> {
  return run(recordingInput, input, async (v, admin) => {
    const w = await find({ id: v.id });
    if (Date.parse(w.starts_at) > Date.now()) throw new Refused("It has not started yet.");
    await change(w.id, { recording_url: v.recordingUrl });
    await logAdmin(
      admin,
      "recording saved",
      `workshop:${w.id}`,
      `${v.recordingUrl ? "Recording added to" : "Recording taken off"} ${w.title}, ${dayWords(w.starts_at)}`
    );
    return v.recordingUrl ? "The recording is saved." : "Recording taken off.";
  });
}
