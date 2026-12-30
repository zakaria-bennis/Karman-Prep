"use server";
/*
 * The school admin's actions: invite and remove teachers, hand a class to a teacher, and billing.
 * Every one checks on the server that the signed-in member is an admin of their school, and that
 * whatever it touches (a class, a member, an invite) belongs to that school. Inputs are checked
 * with Zod, and nothing changes while a Karman admin is only viewing as the member. Results come back as a short line for the screen; billing redirects to Stripe.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { takeAsk } from "@/lib/question-ask/limit";
import { VIEWING_AS, requireSchoolContext, type SchoolContext } from "@/lib/school/access";
import { recordRenewal, renewalCheckoutUrl, schoolPortalUrl } from "@/lib/school/billing";
import { exactly } from "@/lib/db/exact-email";
import { untypedAdmin } from "@/lib/school/db";
import { sendInviteEmail } from "@/lib/school/email";
import { isMember } from "@/lib/school/teachers";
import type { Result } from "./actions";

const uuid = z.string().uuid();
const fail = (message: string): Result => ({ ok: false, message });
const refresh = () => revalidatePath("/school", "layout");
/** How long an invite can be used, as the table gives a new one. */
const INVITE_DAYS = 14;
const ONLY_ADMIN = "Only a school admin can do that.";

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
    return fail("They are already part of your school.");
  // an expired invite still holds the one open slot per email: close it so a new one can be sent
  await supabase
    .from("school_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("school_id", ctx.school.id)
    .ilike("email", exactly(email))
    .is("accepted_at", null)
    .is("revoked_at", null)
    .lte("expires_at", new Date().toISOString());
  const place = await takeInvite(ctx);
  if (!place.ok) return noInviteLeft(place.why);
  const { error } = await supabase.from("school_invites").insert({
    school_id: ctx.school.id,
    email,
    role,
    invited_by_user_id: ctx.viewer.userId,
  });
  // asked again, on purpose or not: the invite they have starts its days over, and its email goes out
  if (error?.code === "23505") {
    const again = await sendAgain(ctx, { email });
    if (!again.ok) await place.giveBack();
    return again;
  }
  if (error) await place.giveBack();
  if (error) {
    console.error("[school] invite failed", error.message);
    return fail("We couldn't save the invite. Try again.");
  }
  const sent = await sendInviteEmail(email, {
    from: ctx.viewer.firstName ?? "Your school",
    school: ctx.school.name,
    role,
  });
  refresh();
  return {
    ok: true,
    message: sent
      ? `Invite sent to ${email}.`
      : `Invite saved. ${email} signs in at karmanprep.com/school with that email.`,
  };
}

/** An open invite's days start over and its email goes out again. The role is the one it was made with. */
async function sendAgain(
  ctx: SchoolContext,
  which: { email: string } | { id: string }
): Promise<Result> {
  const open = untypedAdmin()
    .from("school_invites")
    .update({ expires_at: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString() })
    .eq("school_id", ctx.school.id)
    .is("accepted_at", null)
    .is("revoked_at", null);
  const { data, error } = await (
    "id" in which ? open.eq("id", which.id) : open.ilike("email", exactly(which.email))
  ).select("email, role");
  if (error) {
    console.error("[school] invite not sent again", error.message);
    return fail("We couldn't send it again. Try again.");
  }
  const invite = data?.[0] as { email: string; role: "admin" | "teacher" } | undefined;
  if (!invite) return fail("That invite was not found.");
  const sent = await sendInviteEmail(invite.email, {
    from: ctx.viewer.firstName ?? "Your school",
    school: ctx.school.name,
    role: invite.role,
  });
  refresh();
  return {
    ok: true,
    message: sent
      ? `Invite sent to ${invite.email} again.`
      : `The invite is open. ${invite.email} signs in at karmanprep.com/school with that email.`,
  };
}

export async function resendInvite(input: { inviteId: string }): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const id = uuid.safeParse(input?.inviteId);
  if (!id.success) return fail("That invite was not found.");
  const place = await takeInvite(ctx);
  if (!place.ok) return noInviteLeft(place.why);
  const again = await sendAgain(ctx, { id: id.data });
  if (!again.ok) await place.giveBack();
  return again;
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
  return { ok: true, message: "Invite cancelled." };
}

export async function removeMember(input: { userId: string }): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const id = uuid.safeParse(input?.userId);
  if (!id.success) return fail("That person was not found.");
  if (id.data === ctx.viewer.userId) return fail("You can't remove yourself.");
  const supabase = untypedAdmin();
  if (!(await isMember(ctx.school.id, id.data))) return fail("That person was not found.");
  // their classes stay, with no teacher, until an admin hands them on
  const { error: classError } = await supabase
    .from("school_classes")
    .update({ teacher_user_id: null })
    .eq("school_id", ctx.school.id)
    .eq("teacher_user_id", id.data);
  if (classError) return fail("We couldn't remove them. Try again.");
  const { error } = await supabase
    .from("school_members")
    .delete()
    .eq("school_id", ctx.school.id)
    .eq("user_id", id.data);
  if (error) return fail("We couldn't remove them. Try again.");
  // an invite still open for them must not bring them back
  const { data: removed } = await supabase
    .from("users")
    .select("email")
    .eq("id", id.data)
    .maybeSingle();
  const removedEmail = (removed?.email as string | null | undefined) ?? null;
  if (removedEmail)
    await supabase
      .from("school_invites")
      .update({ revoked_at: new Date().toISOString() })
      .eq("school_id", ctx.school.id)
      .ilike("email", exactly(removedEmail))
      .is("accepted_at", null)
      .is("revoked_at", null);
  refresh();
  return { ok: true, message: "Removed. Their classes wait for a new teacher." };
}

const roleSchema = z.object({ userId: uuid, role: z.enum(["teacher", "admin"]) }).strict();

export async function changeRole(input: z.input<typeof roleSchema>): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const parsed = roleSchema.safeParse(input);
  if (!parsed.success) return fail("That person was not found.");
  if (parsed.data.userId === ctx.viewer.userId) return fail("Another admin can change your role.");
  const { data, error } = await untypedAdmin()
    .from("school_members")
    .update({ role: parsed.data.role })
    .eq("school_id", ctx.school.id)
    .eq("user_id", parsed.data.userId)
    .select("user_id");
  if (error || !data?.length) return fail("That person was not found.");
  refresh();
  return { ok: true, message: parsed.data.role === "admin" ? "Now an admin." : "Now a teacher." };
}

const handSchema = z.object({ classId: uuid, teacherUserId: uuid.nullable() }).strict();

/** Gives a class to one of the school's teachers (or to nobody). */
export async function handClass(input: z.input<typeof handSchema>): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  const parsed = handSchema.safeParse(input);
  if (!parsed.success) return fail("Pick a teacher.");
  const { classId, teacherUserId } = parsed.data;
  if (teacherUserId && !(await isMember(ctx.school.id, teacherUserId)))
    return fail("That teacher is not part of your school.");
  const { data, error } = await untypedAdmin()
    .from("school_classes")
    .update({ teacher_user_id: teacherUserId })
    .eq("id", classId)
    .eq("school_id", ctx.school.id)
    .is("archived_at", null)
    .select("name");
  if (error || !data?.length) return fail("That class was not found.");
  refresh();
  return { ok: true, message: teacherUserId ? "Handed over." : "The class has no teacher now." };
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

export async function startRenewal(): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  let url: string | null;
  try {
    url = await renewalCheckoutUrl(ctx);
  } catch (error) {
    console.error("[school] renewal checkout failed", error);
    return fail("Stripe could not open checkout. Try again in a minute.");
  }
  if (!url) return fail("Your renewal is already set up. Reload this page to see it.");
  redirect(url);
}

export async function openBilling(): Promise<Result> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return fail(ctx);
  let url: string;
  try {
    url = await schoolPortalUrl(ctx);
  } catch (error) {
    console.error("[school] billing portal failed", error);
    return fail("Stripe could not open billing. Try again in a minute.");
  }
  redirect(url);
}

const renewalSchema = z.string().regex(/^cs_(test|live)_[A-Za-z0-9]+$/);

/** Called by the billing page when Stripe sends the admin back with a checkout id. */
export async function confirmRenewal(sessionId: string): Promise<boolean> {
  const ctx = await adminContext();
  if (typeof ctx === "string") return false;
  const parsed = renewalSchema.safeParse(sessionId);
  if (!parsed.success) return false;
  return recordRenewal(ctx, parsed.data);
}
