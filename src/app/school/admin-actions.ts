"use server";
/*
 * The school admin's actions: invite and remove teachers, and hand a class to a teacher.
 * Every one checks on the server that the signed-in member is an admin of their school, and that
 * whatever it touches (a class, a member, an invite) belongs to that school. Inputs are checked
 * with Zod, and nothing changes while a Karman admin is only viewing as the member. Results come back as a short line for the screen.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { takeAsk } from "@/lib/question-ask/limit";
import {
  VIEWING_AS,
  requireSchoolContext,
  visibleClasses,
  type SchoolContext,
} from "@/lib/school/access";
import { exactly } from "@/lib/db/exact-email";
import { untypedAdmin } from "@/lib/school/db";
import { sendInviteEmail } from "@/lib/school/email";
import { inviteEnds, saveInvite } from "@/lib/school/invites";
import { tellHanded, tellRemoved, tellRole } from "@/lib/school/member-news";
import { isMember, takeOffSchool } from "@/lib/school/teachers";
import type { Result } from "./actions";
import { classGone } from "./class-gone";

const uuid = z.string().uuid();
const fail = (message: string): Result => ({ ok: false, message });
const refresh = () => revalidatePath("/school", "layout");
const ONLY_ADMIN = "Only a school administrator can make this change.";

/** The school admin who may change things, or the line to show anyone else. */
async function adminContext(): Promise<SchoolContext | string> {
  const ctx = await requireSchoolContext();
  if (ctx.role !== "admin") return ONLY_ADMIN;
  return ctx.readOnly ? VIEWING_AS : ctx;
}

const inviteSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Check the email address.").max(254),
    role: z.enum(["teacher", "admin"]),
  })
  .strict();

/** Invites one school may send in a day: those it canceled and those sent again are included. */
const INVITES_A_DAY = 100;
const takeInvite = (ctx: SchoolContext) =>
  takeAsk(`school-invites:${ctx.school.id}`, INVITES_A_DAY);
const noInviteLeft = (why: string) =>
  fail(
    why === "limit"
      ? `Your school has sent ${INVITES_A_DAY} invites today. You can send more tomorrow.`
      : "We couldn't send the invite. Try again."
  );

export async function inviteMember(input: z.input<typeof inviteSchema>): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the email address.");
  const { email, role } = parsed.data;
  const supabase = untypedAdmin();
  // someone already in the school
  const { data: user } = await supabase
    .from("users")
    .select("id")
    .ilike("email", exactly(email))
    .maybeSingle();
  if (user && (await isMember(ctx.school.id, user.id as string)))
    return fail("This account already has access to your school.");
  const place = await takeInvite(ctx);
  if (!place.ok) return noInviteLeft(place.why);
  const saved = await saveInvite({
    schoolId: ctx.school.id,
    email,
    role,
    byUserId: ctx.viewer.userId,
  });
  if (!saved) {
    await place.giveBack();
    return fail("We couldn't save the invite. Try again.");
  }
  // asked again, on purpose or not: the invite they have starts its days over, and its email goes out
  const r = await sendInvite(ctx, email, saved);
  // one they had already may change its role, or keep a wider one than was asked for now
  return saved.again
    ? {
        ...r,
        message: `${email} already had an invite. It is for ${saved.role === "admin" ? "an administrator" : "a teacher"}. ${r.message}`,
      }
    : r;
}

/** Who an email about a change says made it. */
const nameOf = (ctx: SchoolContext) => ctx.viewer.firstName ?? "Your school";

/** The invite's email, and what the admin reads. */
async function sendInvite(
  ctx: SchoolContext,
  email: string,
  invite: { role: "admin" | "teacher"; again: boolean }
): Promise<Result> {
  const sent = await sendInviteEmail(email, {
    from: nameOf(ctx),
    school: ctx.school.name,
    role: invite.role,
  });
  refresh();
  return {
    ok: true,
    message: sent
      ? `Invite sent to ${email}${invite.again ? " again" : ""}.`
      : `The invite is saved, but the email was not sent. Ask ${email} to sign in at karmanprep.com/school with that address.`,
  };
}

export async function resendInvite(input: { inviteId: string }): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const id = uuid.safeParse(input?.inviteId);
  if (!id.success) return fail("That invite was not found.");
  const place = await takeInvite(ctx);
  if (!place.ok) return noInviteLeft(place.why);
  const { data, error } = await untypedAdmin()
    .from("school_invites")
    .update({ expires_at: inviteEnds() })
    .eq("id", id.data)
    .eq("school_id", ctx.school.id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("email, role");
  const invite = data?.[0] as { email: string; role: "admin" | "teacher" } | undefined;
  if (error || !invite) {
    if (error) console.error("[school] invite not sent again", error.message);
    await place.giveBack();
    return fail(error ? "We couldn't send it again. Try again." : "That invite was not found.");
  }
  return sendInvite(ctx, invite.email, { role: invite.role, again: true });
}

export async function revokeInvite(input: { inviteId: string }): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const id = uuid.safeParse(input?.inviteId);
  if (!id.success) return fail("That invite was not found.");
  const { data, error } = await untypedAdmin()
    .from("school_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("school_id", ctx.school.id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("email");
  if (error || !data?.length) return fail("That invite was not found.");
  refresh();
  return { ok: true, message: "Invite canceled." };
}

/**
 * Two administrators who take each other's place away in the same moment would leave the school with none.
 * Whoever finishes last sees it, and keeps their own place. False when it came to that, or when `gone`, who was
 * just taken off as one, is one again the same way: what was asked for may not stand, so nobody is written to
 * and the list is looked at again.
 */
async function keepAnAdmin(ctx: SchoolContext, gone: string | null): Promise<boolean> {
  const db = untypedAdmin();
  const { data, error } = await db
    .from("school_members")
    .select("user_id")
    .eq("school_id", ctx.school.id)
    .eq("role", "admin");
  if (error) return true;
  if (data.length) return !data.some((x) => x.user_id === gone);
  const { error: unkept } = await db
    .from("school_members")
    .upsert(
      { school_id: ctx.school.id, user_id: ctx.viewer.userId, role: "admin" },
      { onConflict: "school_id,user_id" }
    );
  if (unkept) console.error("[school] no administrator left:", unkept.message);
  return false;
}

const MEANWHILE = "Someone changed the roles at the same moment. Look at the list again.";

export async function removeMember(input: { userId: string }): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const id = uuid.safeParse(input?.userId);
  if (!id.success) return fail("That person was not found.");
  if (id.data === ctx.viewer.userId) return fail("You cannot remove your own access.");
  if (!(await isMember(ctx.school.id, id.data))) return fail("That person was not found.");
  const left = (await visibleClasses(ctx)).filter((c) => c.teacherUserId === id.data).length;
  if (!(await takeOffSchool(ctx.school.id, id.data)))
    return fail("Their access could not be removed. Try again.");
  if (!(await keepAnAdmin(ctx, id.data))) {
    refresh();
    return fail(MEANWHILE);
  }
  await tellRemoved(id.data, { from: nameOf(ctx), school: ctx.school });
  refresh();
  const need =
    left === 1 ? " Their class needs a new teacher." : " Their classes need a new teacher.";
  return { ok: true, message: `Access removed.${left ? need : ""}` };
}

const roleSchema = z.object({ userId: uuid, role: z.enum(["teacher", "admin"]) }).strict();

export async function changeRole(input: z.input<typeof roleSchema>): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const parsed = roleSchema.safeParse(input);
  if (!parsed.success) return fail("That person was not found.");
  if (parsed.data.userId === ctx.viewer.userId)
    return fail("Another administrator has to change your role.");
  const { data, error } = await untypedAdmin()
    .from("school_members")
    .update({ role: parsed.data.role })
    .eq("school_id", ctx.school.id)
    .eq("user_id", parsed.data.userId)
    .select("user_id");
  if (error || !data?.length) return fail("That person was not found.");
  const { userId, role } = parsed.data;
  if (!(await keepAnAdmin(ctx, role === "teacher" ? userId : null))) {
    refresh();
    return fail(MEANWHILE);
  }
  await tellRole(parsed.data.userId, {
    from: nameOf(ctx),
    school: ctx.school,
    admin: parsed.data.role === "admin",
  });
  refresh();
  return {
    ok: true,
    message:
      parsed.data.role === "admin" ? "The role is now administrator." : "The role is now teacher.",
  };
}

const handSchema = z
  .object({
    classId: uuid,
    teacherUserId: uuid.nullable(),
    /** Who had it on the page this was pressed on. */
    from: uuid.nullable(),
  })
  .strict();

/** Gives a class to one of the school's teachers (or to nobody). Not from a page that is old: whoever was given it
 *  since keeps it. */
export async function handClass(input: z.input<typeof handSchema>): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const parsed = handSchema.safeParse(input);
  if (!parsed.success) return fail("Pick a teacher.");
  const { classId, teacherUserId, from } = parsed.data;
  if (teacherUserId && !(await isMember(ctx.school.id, teacherUserId)))
    return fail("That teacher is not part of your school.");
  const given = untypedAdmin()
    .from("school_classes")
    .update({ teacher_user_id: teacherUserId })
    .eq("id", classId)
    .eq("school_id", ctx.school.id)
    .is("archived_at", null);
  const { data, error } = await (
    from ? given.eq("teacher_user_id", from) : given.is("teacher_user_id", null)
  ).select("name");
  if (error) return fail("The teacher could not be changed. Try again.");
  const done: Result = {
    ok: true,
    message: teacherUserId ? "The class has a new teacher." : "The class no longer has a teacher.",
  };
  if (!data?.length) {
    const now = (await visibleClasses(ctx)).find((c) => c.id === classId);
    if (!now) return classGone(ctx, classId);
    // pressed twice, or by two people who picked the same one
    if (now.teacherUserId === teacherUserId) return done;
    return fail(
      now.teacherUserId
        ? `This class already has a teacher: ${now.teacherName ?? "someone else"}. Reload the page.`
        : "This class no longer has a teacher. Reload the page."
    );
  }
  // an admin who takes the class themselves knows
  if (teacherUserId && teacherUserId !== ctx.viewer.userId)
    await tellHanded(teacherUserId, {
      from: nameOf(ctx),
      classId,
      className: data[0].name as string,
      fresh: false,
    });
  refresh();
  return done;
}

const aboutSchema = z
  .object({
    name: z.string().trim().min(2, "Type the school's name.").max(120),
    contactName: z.string().trim().max(120),
    contactEmail: z.union([
      z.literal(""),
      z.string().trim().email("Check the email address.").max(254),
    ]),
  })
  .strict()
  .refine((v) => !/[<>\p{Cc}]/u.test(v.name + v.contactName), "Use letters and numbers only.");

/** The school's name, and who Karman writes to there. Nothing else about a school is changed by its admin. */
export async function saveSchool(input: z.input<typeof aboutSchema>): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const parsed = aboutSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check what you typed.");
  const { name, contactName, contactEmail } = parsed.data;
  const { data, error } = await untypedAdmin()
    .from("schools")
    .update({
      name,
      contact_name: contactName || null,
      contact_email: contactEmail || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ctx.school.id)
    .select("id");
  if (error || !data?.length) return fail("That didn't save. Try again in a moment.");
  refresh();
  return { ok: true, message: "Saved." };
}
