"use server";

// What the founder does to one person, from their page: place in a class or take them out, give a
// Private student their tutor, link or unlink a parent, change their role, give a diagnostic retake, keep a note. Plan changes are in
// plan-actions.ts. Every action validates with Zod and checks the real admin role on the server first.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { logAbout } from "@/lib/admin/portal/act-log";
import { classNames, dayWords } from "@/lib/admin/portal/class-fit";
import { notProven, provenEmail } from "@/lib/auth/proven-email";
import { adb, namesApart } from "@/lib/admin/portal/db";
import { owesPay } from "@/lib/admin/portal/pay-owed";
import { tellPlaced } from "@/lib/classes/tell";
import { classTutorChatClosed } from "@/lib/chat/refunded";
import { welcomeTeam } from "@/lib/mail/welcome-team";
import { later } from "@/lib/reserve/notify";
import { exactly } from "@/lib/db/exact-email";
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { centralDay } from "@/lib/dates/test-day";
import { effectivePlan, mapGrant, mapSubscription } from "@/lib/admin/plans";
import type { Row } from "@/lib/admin/portal/db";

export type PersonActionResult = { ok: true; message?: string } | { ok: false; error: string };

class Refused extends Error {}

async function run(
  schema: z.ZodType,
  input: unknown,
  fn: (data: never, admin: AdminUser) => Promise<string | undefined>
): Promise<PersonActionResult> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const admin = await requireAdmin();
    const message = await fn(v.data as never, admin);
    revalidatePath("/admin/people", "layout");
    revalidatePath("/admin/cohorts", "layout");
    revalidatePath("/admin/private");
    return { ok: true, message };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof Refused) return { ok: false, error: err.message };
    console.error("[admin/people]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}

const uuid = z.string().uuid("That person was not found.");

const placeSchema = z.object({ userId: uuid, cohortId: z.string().uuid("Pick a class.") });

/** Places a student in a class. A student is in one class at a time, so any other is left first. */
export async function placeInClass(input: unknown): Promise<PersonActionResult> {
  return run(
    placeSchema,
    input,
    async ({ userId, cohortId }: z.infer<typeof placeSchema>, admin) => {
      const db = adb();
      const [{ data: who }, { data: cohort }, { data: seated }] = await Promise.all([
        db.from("users").select("id, role").eq("id", userId).maybeSingle(),
        db
          .from("cohorts")
          .select("id, name, max_size, archived_at")
          .eq("id", cohortId)
          .maybeSingle(),
        db.from("cohort_members").select("user_id").eq("cohort_id", cohortId).is("left_at", null),
      ]);
      if (!who || who.role !== "student")
        throw new Refused("Only students can be placed in a class.");
      if (!cohort || cohort.archived_at) throw new Refused("That class is not open.");
      const filled = (seated ?? []) as Array<{ user_id: string }>;
      if (filled.some((m) => m.user_id === userId)) {
        if (!(await classTutorChatClosed(userId))) return `Already in ${cohort.name}.`;
        // refunded, and placed by hand since: the seat dates from now, which opens their tutor's chat
        const again = await db
          .from("cohort_members")
          .update({ joined_at: new Date().toISOString() })
          .eq("cohort_id", cohortId)
          .eq("user_id", userId)
          .is("left_at", null);
        if (again.error) throw new Error(again.error.message);
        await logAbout(
          admin,
          "placed in class",
          userId,
          (name) => `Placed ${name} in ${cohort.name} again`
        );
        return `Placed in ${cohort.name} again. Their chat with its tutor is open.`;
      }
      if (filled.length >= (cohort.max_size ?? 6)) throw new Refused(`${cohort.name} is full.`);
      const now = new Date().toISOString();
      const left = await db
        .from("cohort_members")
        .update({ left_at: now })
        .eq("user_id", userId)
        .is("left_at", null)
        .select("cohort_id");
      if (left.error) throw new Error(left.error.message);
      const { error } = await db
        .from("cohort_members")
        .upsert({ cohort_id: cohortId, user_id: userId, joined_at: now, left_at: null });
      if (error) throw new Error(error.message);
      const from = await classNames(
        ((left.data ?? []) as Array<{ cohort_id: string }>).map((m) => m.cohort_id)
      );
      await logAbout(admin, "placed in class", userId, (name) =>
        from ? `Moved ${name} from ${from} to ${cohort.name}` : `Placed ${name} in ${cohort.name}`
      );
      later(() => tellPlaced(cohortId, userId));
      return `${from ? `Moved from ${from} to` : "Placed in"} ${cohort.name}. They are being emailed.`;
    }
  );
}

const leaveSchema = z.object({ userId: uuid, cohortId: z.string().uuid() });

/** Takes a student out of a class (kept in its history). */
export async function takeOutOfClass(input: unknown): Promise<PersonActionResult> {
  return run(
    leaveSchema,
    input,
    async ({ userId, cohortId }: z.infer<typeof leaveSchema>, admin) => {
      const db = adb();
      const { data, error } = await db
        .from("cohort_members")
        .update({ left_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("cohort_id", cohortId)
        .is("left_at", null)
        .select("user_id");
      if (error) throw new Error(error.message);
      const { data: c } = await db.from("cohorts").select("name").eq("id", cohortId).maybeSingle();
      const from = c?.name ?? "that class";
      // moved or taken out since this page was opened, perhaps into another class: nobody was taken out now
      if (!data?.length)
        throw new Refused(`They are not in ${from} any more. Reload to see where they are.`);
      await logAbout(admin, "taken out of class", userId, (name) => `Took ${name} out of ${from}`);
      return "Taken out of the class.";
    }
  );
}

const linkSchema = z.object({
  userId: uuid,
  /** The other person, found by email. */
  email: z.string().trim().toLowerCase().email("Type the other person's email."),
  /** Who he was told that is, by users.id. Without it nobody is linked: he is asked first. */
  told: uuid.optional(),
});

/** Who a link would join, for the question. */
export interface LinkAsk {
  id: string;
  parent: string;
  student: string;
}

/** What the two are called, told apart when they share a name. */
const pairNames = (a: Row, b: Row) => {
  const names = namesApart([a, b] as Array<{ id: string }>);
  return (who: unknown) => names.get(String(who)) ?? "Someone";
};
const WHO = "id, role, first_name, last_name, email, clerk_id";

/** Links a parent and a student. Works from either one's page. The first press only answers with `ask`: who it is. */
export async function linkFamily(input: unknown): Promise<PersonActionResult & { ask?: LinkAsk }> {
  let ask: LinkAsk | undefined;
  const r = await run(
    linkSchema,
    input,
    async ({ userId, email, told }: z.infer<typeof linkSchema>, admin) => {
      const db = adb();
      const [{ data: me }, { data: other }] = await Promise.all([
        db.from("users").select(WHO).eq("id", userId).maybeSingle(),
        db.from("users").select(WHO).ilike("email", exactly(email)).maybeSingle(),
      ]);
      if (!me) throw new Refused("That person was not found.");
      if (!other) throw new Refused("Nobody has an account with that email yet.");
      const pair =
        me.role === "parent" && other.role === "student"
          ? { parent_user_id: me.id, student_user_id: other.id }
          : me.role === "student" && other.role === "parent"
            ? { parent_user_id: other.id, student_user_id: me.id }
            : null;
      if (!pair) throw new Refused("A link joins one parent and one student.");
      // a parent reads a child's work from here on: both are who their email says
      for (const [who, address] of [
        [other.clerk_id, email],
        [me.clerk_id, me.email],
      ] as const)
        if (!(await provenEmail(who, address))) throw new Refused(notProven(address));
      const called = pairNames(me, other);
      const [parent, student] = [called(pair.parent_user_id), called(pair.student_user_id)];
      if (told !== other.id) {
        ask = { id: String(other.id), parent, student };
        throw new Refused("Nobody was linked yet.");
      }
      const { error } = await db.from("parent_student_links").insert(pair);
      if (error && error.code !== "23505") throw new Error(error.message);
      if (error) return `${parent} is linked to ${student} already.`;
      await logAbout(
        admin,
        "family linked",
        [pair.parent_user_id, pair.student_user_id],
        (parent, student) => `Linked ${parent} as a parent of ${student}`
      );
      return `${parent} is linked to ${student}.`;
    }
  );
  return ask ? { ...r, ask } : r;
}

const unlinkSchema = z.object({ parentId: uuid, studentId: uuid });

export async function unlinkFamily(input: unknown): Promise<PersonActionResult> {
  return run(
    unlinkSchema,
    input,
    async ({ parentId, studentId }: z.infer<typeof unlinkSchema>, admin) => {
      const { data, error } = await adb()
        .from("parent_student_links")
        .delete()
        .eq("parent_user_id", parentId)
        .eq("student_user_id", studentId)
        .select("parent_user_id");
      if (error) throw new Error(error.message);
      const both = await adb().from("users").select(WHO).in("id", [parentId, studentId]);
      const called = namesApart((both.data ?? []) as Array<{ id: string }>);
      if (data?.length)
        await logAbout(
          admin,
          "family unlinked",
          [parentId, studentId],
          (parent, student) => `Unlinked ${parent} from ${student}`
        );
      return `${called.get(parentId) ?? "The parent"} is not linked to ${called.get(studentId) ?? "the student"} any more.`;
    }
  );
}

/** "affiliate tutor", from affiliate_tutor. */
const roleWord = (role: unknown) => String(role).replace("_", " ");

const A_ROLE = {
  student: "a student",
  parent: "a parent",
  tutor: "a Karman tutor",
  admin: "an admin",
} as const;

const roleSchema = z.object({
  userId: uuid,
  role: z.enum(["student", "parent", "tutor", "admin"]),
});

/** What a tutor still teaches, by name, with the way on; null for nothing. A closed class holds nobody: its days are
 *  off, a chat needs the tutor's role (lib/chat/extras.ts), pay is asked for apart, and bringing the class back says
 *  that its tutor is gone. */
async function stillTeaches(userId: string): Promise<string | null> {
  const db = adb();
  const [classes, given, workshops] = await Promise.all([
    db
      .from("cohorts")
      .select("name")
      .eq("tutor_user_id", userId)
      .neq("status", "completed")
      .is("archived_at", null)
      .is("ended_at", null),
    db
      .from("tutor_assignments")
      .select("student_user_id")
      .eq("tutor_user_id", userId)
      .is("ended_at", null),
    db
      .from("live_events")
      .select("starts_at")
      .eq("kind", "workshop")
      .eq("host_user_id", userId)
      .is("cancelled_at", null)
      .gt("ends_at", new Date().toISOString())
      .order("starts_at"),
  ]);
  const failed = classes.error ?? given.error ?? workshops.error;
  if (failed) throw new Error(failed.message);
  const open = ((classes.data ?? []) as Array<{ name: string }>).map((c) => c.name);
  const ids = ((given.data ?? []) as Array<{ student_user_id: string }>).map(
    (g) => g.student_user_id
  );
  let names: string[] = [];
  if (ids.length) {
    const students = await db
      .from("users")
      .select("id, first_name, last_name, email")
      .in("id", ids);
    if (students.error) throw new Error(students.error.message);
    names = [...namesApart((students.data ?? []) as Array<{ id: string }>).values()];
  }
  const all = new Intl.ListFormat("en-US");
  const shows = ((workshops.data ?? []) as Array<{ starts_at: string }>).map((w) =>
    dayWords(w.starts_at)
  );
  const said = [
    open.length &&
      `They still teach ${all.format(open)}. In Classes, open each and press Change: give it to another tutor, or close it.`,
    ids.length &&
      `They are still the tutor of ${all.format(names.length ? names : ["a student"])}. Give each another tutor on their own page.`,
    shows.length &&
      `They still teach ${shows.length === 1 ? "the workshop of" : "workshops:"} ${shows.join("; ")}. In Workshops, pick someone else to teach, or call it off.`,
  ].filter(Boolean);
  return said.length ? said.join(" ") : null;
}

/** The class a student still sits in, Karman's or their school's, and the tutor they still have, by name, with the way
 *  on; null for none. A finished class, and one of a school that is closed, holds nobody. */
async function stillLearns(userId: string): Promise<string | null> {
  const db = adb();
  const [seats, given, atSchool] = await Promise.all([
    db.from("cohort_members").select("cohort_id").eq("user_id", userId).is("left_at", null),
    db
      .from("tutor_assignments")
      .select("tutor_user_id")
      .eq("student_user_id", userId)
      .is("ended_at", null),
    db
      .from("school_seats")
      .select("class_id, school_id")
      .eq("student_user_id", userId)
      .is("removed_at", null),
  ]);
  const unread = seats.error ?? given.error ?? atSchool.error;
  if (unread) throw new Error(unread.message);
  const sits = ((seats.data ?? []) as Array<{ cohort_id: string }>).map((m) => m.cohort_id);
  const tutor = ((given.data ?? []) as Array<{ tutor_user_id: string }>)[0]?.tutor_user_id;
  const places = (atSchool.data ?? []) as Array<{ class_id: string; school_id: string }>;
  const none = Promise.resolve({ data: null, error: null });
  const [classes, teacher, rooms, schools] = await Promise.all([
    sits.length
      ? db.from("cohorts").select("name, status, sat_date, ended_at, archived_at").in("id", sits)
      : none,
    tutor ? db.from("users").select("first_name, last_name").eq("id", tutor).maybeSingle() : none,
    places.length
      ? db
          .from("school_classes")
          .select("name, school_id, archived_at")
          .in("id", [...new Set(places.map((p) => p.class_id))])
      : none,
    places.length
      ? db
          .from("schools")
          .select("id, name, closed_at")
          .in("id", [...new Set(places.map((p) => p.school_id))])
      : none,
  ]);
  const failed = classes.error ?? teacher.error ?? rooms.error ?? schools.error;
  if (failed) throw new Error(failed.message);
  type Sat = { name: string } & Parameters<typeof cohortEnded>[0];
  const open = ((classes.data ?? []) as Sat[])
    .filter((c) => !cohortEnded(c, centralDay()))
    .map((c) => c.name);
  const runs = new Map(
    ((schools.data ?? []) as Array<{ id: string; name: string; closed_at: string | null }>)
      .filter((s) => !s.closed_at)
      .map((s) => [s.id, s.name])
  );
  const taught = (
    (rooms.data ?? []) as Array<{ name: string; school_id: string; archived_at: string | null }>
  )
    .filter((c) => !c.archived_at && runs.has(c.school_id))
    .map((c) => `${c.name} at ${runs.get(c.school_id)}`);
  const said = [
    taught.length &&
      `They are still a student in ${new Intl.ListFormat("en-US").format(taught)}. Ask the school to take them out first.`,
    open.length &&
      `They are still a student in ${new Intl.ListFormat("en-US").format(open)}. Take them out under Work, Class.`,
    tutor &&
      `${nameOf(teacher.data, "A tutor")} is still their tutor. Remove the tutor under Work, Class.`,
  ].filter(Boolean);
  return said.length ? said.join(" ") : null;
}

/** The school someone still works for, open or closed: our own lists of tutors leave its staff out (school-staff.ts). */
async function staffOf(userId: string): Promise<string | null> {
  const { data } = await adb()
    .from("school_members")
    .select("school:schools!school_members_school_id_fkey (name)")
    .eq("user_id", userId)
    .limit(1);
  const row = (data as Array<{ school: { name: string } | { name: string }[] | null }> | null)?.[0];
  return [row?.school].flat()[0]?.name ?? null;
}

/** Changes a role. An admin cannot take away their own admin role here, and someone with a family keeps their role
 *  until it is unlinked: a link joins one parent and one student. */
export async function setRole(input: unknown): Promise<PersonActionResult> {
  return run(roleSchema, input, async ({ userId, role }: z.infer<typeof roleSchema>, admin) => {
    if (userId === admin.userId && role !== "admin")
      throw new Refused("You cannot take away your own admin role.");
    const { data: me, error: unread } = await adb()
      .from("users")
      .select("role, email, first_name, last_name")
      .eq("id", userId)
      .maybeSingle();
    if (unread) throw new Error(unread.message);
    if (!me) throw new Refused("That person was not found.");
    if (me.role !== role) {
      const family = await adb()
        .from("parent_student_links")
        .select("parent_user_id")
        .or(`parent_user_id.eq.${userId},student_user_id.eq.${userId}`)
        .limit(1);
      if (family.error) throw new Error(family.error.message);
      if (family.data?.length) throw new Refused("Unlink their family first.");
      const seat = me.role === "student" ? await stillLearns(userId) : null;
      if (seat) throw new Refused(seat);
    }
    if (role !== "tutor" && role !== "admin") {
      // a tutor who leaves hands over first: their classes and students would be left with nobody
      const held = await stillTeaches(userId);
      if (held) throw new Refused(held);
    }
    // only a tutor can be paid out, so what is owed goes first
    if (role !== "tutor" && me.role === "tutor" && (await owesPay(userId)))
      throw new Refused("Karman still owes them pay. Pay them out first, in Money, Tutor pay.");
    if (role !== "tutor" && me.role === "tutor" && me.email) {
      // the link in their acceptance email is for a first account: a role changed here is the later word
      const { error: kept } = await adb()
        .from("tutor_applications")
        .update({ account_opened_at: new Date().toISOString() })
        .eq("status", "accepted")
        .is("account_opened_at", null)
        .ilike("email", exactly(me.email));
      if (kept) throw new Error(kept.message);
    }
    const { error } = await adb().from("users").update({ role }).eq("id", userId);
    if (error) throw new Error(error.message);
    if (me.role !== role)
      await logAbout(
        admin,
        "role changed",
        userId,
        (name) => `Changed the role of ${name} from ${roleWord(me.role)} to ${roleWord(role)}`
      );
    if (role === "tutor") later(() => welcomeTeam(userId));
    const name = nameOf(me, me.email ? String(me.email) : "This person");
    const at = role === "tutor" ? await staffOf(userId) : null;
    return `Role changed. ${name} is ${A_ROLE[role]} now.${at ? ` They are still on the staff of ${at}, so they cannot be given Karman classes or students.` : ""}`;
  });
}

const retakeSchema = z.object({ userId: uuid });

/** One more diagnostic retake. */
export async function giveRetake(input: unknown): Promise<PersonActionResult> {
  return run(retakeSchema, input, async ({ userId }: z.infer<typeof retakeSchema>, admin) => {
    const db = adb();
    const { data, error } = await db
      .from("users")
      .select("diagnostic_retakes_remaining")
      .eq("id", userId)
      .maybeSingle();
    if (error || !data) throw new Refused("That person was not found.");
    const next = Number(data.diagnostic_retakes_remaining ?? 0) + 1;
    const up = await db
      .from("users")
      .update({ diagnostic_retakes_remaining: next })
      .eq("id", userId);
    if (up.error) throw new Error(up.error.message);
    await logAbout(
      admin,
      "retake given",
      userId,
      (name) => `Gave ${name} one more diagnostic retake`
    );
    return "Retake given.";
  });
}

const noteSchema = z.object({
  userId: uuid,
  body: z
    .string()
    .trim()
    .min(2, "Write the note first.")
    .max(2000, "Keep it under 2,000 characters."),
});

/** A note on the person (a refund promised, a call, anything to remember). Kept with their CRM
 *  contact, so it shows in Leads too. */
export async function addNote(input: unknown): Promise<PersonActionResult> {
  return run(noteSchema, input, async ({ userId, body }: z.infer<typeof noteSchema>, admin) => {
    const db = adb();
    const { data: who } = await db.from("users").select("email").eq("id", userId).maybeSingle();
    if (!who) throw new Refused("That person was not found.");
    // the CRM's own key (lib/admin/crm): the lower-cased email, or user:<id> without one
    const key = who.email ? String(who.email).trim().toLowerCase() : `user:${userId}`;
    // a note hangs off the person's contact row, which most people do not have yet
    const { error: contactError } = await db
      .from("crm_contacts")
      .upsert({ contact_key: key }, { onConflict: "contact_key", ignoreDuplicates: true });
    if (contactError) throw new Error(contactError.message);
    const { error } = await db
      .from("crm_notes")
      .insert({ contact_key: key, body, author_user_id: admin.userId });
    if (error) throw new Error(error.message);
    return "Note saved.";
  });
}

const tutorSchema = z.object({ userId: uuid, tutorId: z.string().uuid("Pick a tutor.") });
const PRIVATE: readonly string[] = ["private-10", "private-20"];
const nameOf = (u: { first_name?: unknown; last_name?: unknown } | null | undefined, or: string) =>
  [u?.first_name, u?.last_name].filter((p) => typeof p === "string" && p).join(" ") || or;

/** A tutor is not taken from a student while sessions with them are booked. */
async function noneBooked(userId: string, tutorId: string, then: string) {
  const db = adb();
  const [{ data: booked, error }, { data: old }] = await Promise.all([
    db
      .from("bookings")
      .select("id")
      .eq("student_id", userId)
      .eq("tutor_id", tutorId)
      .eq("status", "scheduled")
      // one still running counts too: compared by its end, not its start
      .gt("scheduled_end", new Date().toISOString())
      .limit(100),
    db.from("users").select("first_name, last_name").eq("id", tutorId).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  const n = (booked ?? []).length;
  if (n > 0)
    throw new Refused(
      `This student still has ${n === 1 ? "1 booked session" : `${n} booked sessions`} with ${nameOf(old, "their tutor")}. Cancel or move ${n === 1 ? "it" : "them"} first, then ${then}.`
    );
}

const noTutorSchema = z.object({ userId: uuid, tutorId: uuid });

/** Removes a student's one-to-one tutor, with nobody in their place. */
export async function takeTutorAway(input: unknown): Promise<PersonActionResult> {
  return run(
    noTutorSchema,
    input,
    async ({ userId, tutorId }: z.infer<typeof noTutorSchema>, admin) => {
      await noneBooked(userId, tutorId, "remove the tutor");
      const { data, error } = await adb()
        .from("tutor_assignments")
        .update({ ended_at: new Date().toISOString() })
        .eq("student_user_id", userId)
        .eq("tutor_user_id", tutorId)
        .is("ended_at", null)
        .select("id");
      if (error) throw new Error(error.message);
      if (data?.length)
        await logAbout(
          admin,
          "tutor taken away",
          [userId, tutorId],
          (student, teacher) => `Removed ${teacher} as the tutor of ${student}`
        );
      return "They have no tutor now.";
    }
  );
}

/** Gives a Private student their one-to-one tutor. Only a real tutor with a connected calendar can be
 *  given (the booking function accepts nothing else, migration 20261008080327). A student has one
 *  tutor at a time: the current one is ended first, and put back if the new one cannot be saved.
 *  A change is refused while sessions with the current tutor are still booked. Nobody is notified. */
export async function assignTutor(input: unknown): Promise<PersonActionResult> {
  return run(
    tutorSchema,
    input,
    async ({ userId, tutorId }: z.infer<typeof tutorSchema>, admin) => {
      const db = adb();
      const [{ data: who }, { data: tutor }, { data: current }] = await Promise.all([
        db.from("users").select("id, clerk_id, role").eq("id", userId).maybeSingle(),
        db
          .from("users")
          .select("id, role, first_name, last_name, cal_connected_at, cal_event_type_id")
          .eq("id", tutorId)
          .maybeSingle(),
        db
          .from("tutor_assignments")
          .select("id, tutor_user_id")
          .eq("student_user_id", userId)
          .is("ended_at", null)
          .maybeSingle(),
      ]);
      if (!who || who.role !== "student") throw new Refused("Only students can have a tutor.");
      if (!tutor || tutor.role !== "tutor") throw new Refused("That person is not a tutor.");
      const name = nameOf(tutor, "This tutor");
      const was = current as { id: string; tutor_user_id: string } | null;
      if (was?.tutor_user_id === tutorId) return `Already with ${name}.`;
      if (!was) {
        // a student who already has a tutor may be moved; a new one-to-one tutor needs Private
        const clerkId = String(who.clerk_id ?? "");
        const [subs, grants] = await Promise.all([
          db.from("subscriptions").select("*").eq("user_id", clerkId),
          db.from("plan_grants").select("*").in("user_id", [clerkId, userId]),
        ]);
        if (subs.error || grants.error) throw new Error("The plan could not be read.");
        const plan = effectivePlan(
          ((subs.data ?? []) as Row[]).map(mapSubscription),
          ((grants.data ?? []) as Row[]).map(mapGrant),
          new Date()
        );
        if (!PRIVATE.includes(plan.planId))
          throw new Refused("Only a student on Private has a one-to-one tutor.");
      }
      // the booking function needs both: a connected calendar and its booking type (cal-oauth.ts can
      // record a connection with no booking type found)
      if (!tutor.cal_connected_at || !tutor.cal_event_type_id)
        throw new Refused(
          `${name} has not connected their calendar yet. They need to connect it in their tutor portal first.`
        );
      if (was) {
        await noneBooked(userId, was.tutor_user_id, "change the tutor");
        const ended = await db
          .from("tutor_assignments")
          .update({ ended_at: new Date().toISOString() })
          .eq("id", was.id)
          .is("ended_at", null);
        if (ended.error) throw new Error(ended.error.message);
      }
      const { error } = await db
        .from("tutor_assignments")
        .insert({ tutor_user_id: tutorId, student_user_id: userId });
      if (error) {
        if (was) {
          const undo = await db
            .from("tutor_assignments")
            .update({ ended_at: null })
            .eq("id", was.id);
          if (undo.error) {
            console.error("[admin/people] tutor undo failed", undo.error);
            throw new Refused(
              "The new tutor could not be saved, and the old one could not be put back. This student has no tutor now: give them one again."
            );
          }
        }
        if (error.code === "23505")
          throw new Refused(
            "Someone else just changed this student's tutor. Reload and try again."
          );
        throw new Error(error.message);
      }
      await logAbout(admin, "tutor given", [userId, tutorId], (student, teacher) =>
        was ? `Moved ${student} to the tutor ${teacher}` : `Gave ${student} the tutor ${teacher}`
      );
      return `${name} is now their tutor.`;
    }
  );
}
