"use server";

/*
 * The student's Settings actions: their choices (kept with the account), their name and picture,
 * their test date, and a parent's invite. Each one acts only on the signed-in student's own
 * account; an admin previewing a student can look but not change anything (own-student.ts).
 */
import { savedTestDateProblem } from "@/lib/onboarding/sat-date-check";
import { testDateOpen } from "@/lib/dates/test-day";
import { endPlansOnNewDate } from "@/lib/checkout/package-rules";
import { clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isDevAuthBypassActive } from "@/lib/auth/dev-auth";
import { appUrl } from "@/lib/billing-portal/stripe";
import {
  confirmInvite,
  createInvite,
  declineInvite,
  claimsToAnswer,
  type StudentClaim,
} from "@/lib/parent/invites";
import { formatLinkCode, PARENT_INVITE_LIMITS } from "@/lib/parent/parent-invite-model";
import { connectedParents, disconnectParentStudent } from "@/lib/parent/student-invites";
import {
  TEST_TYPES,
  describeTest,
  type TestType,
} from "@/components/student-portal/settings/test-dates";
import { mergePrefs, ownStudent, portalDb, viewedStudent, type Failure } from "./own-student";
import { isPhotoUrl, prefsPatchSchema } from "./prefs";
import { emptySchema, nameSchema } from "./settings-schemas";

// ---------------------------------------------------------------- choices

const prefsSchema = z.object({ patch: prefsPatchSchema }).strict();

/** Saves changed choices (the client sends one change set after the student stops moving a
 *  control). Nothing on the page is redrawn from the server for this. */
export async function actionSavePrefs(input: unknown): Promise<{ ok: true } | Failure> {
  const parsed = prefsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That choice could not be saved." };
  const who = await ownStudent();
  if (!who.ok) return who;
  return mergePrefs(who.student.id, parsed.data.patch);
}

// ---------------------------------------------------------------- name

export async function actionSaveName(
  input: unknown
): Promise<{ ok: true; first: string; last: string } | Failure> {
  const parsed = nameSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your name." };
  const who = await ownStudent();
  if (!who.ok) return who;
  const { first, last } = parsed.data;
  const { error } = await portalDb()
    .from("users")
    .update({ first_name: first, last_name: last || null })
    .eq("id", who.student.id);
  if (error) {
    console.error("[settings] name save failed:", error.message);
    return { ok: false, error: "That didn't save. Try again in a moment." };
  }
  // Clerk keeps the name too (its sign-in emails greet the student). The local sign-in bypass has
  // no Clerk account behind it, so it is left alone there.
  if (!isDevAuthBypassActive()) {
    try {
      const clerk = await clerkClient();
      await clerk.users.updateUser(who.student.clerkId, { firstName: first, lastName: last });
    } catch (e) {
      console.error("[settings] Clerk name update failed:", e instanceof Error ? e.message : e);
    }
  }
  revalidatePath("/dashboard/student");
  return { ok: true, first, last };
}

// ---------------------------------------------------------------- picture

/** Copies the student's Clerk picture (just set or removed on the page) into the account: the portal
 *  draws it, and tutors see it (users.avatar_url). The address is read from Clerk, never sent. */
export async function actionSyncPhoto(
  input: unknown
): Promise<{ ok: true; photo: string | null } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await ownStudent();
  if (!who.ok) return who;
  if (isDevAuthBypassActive()) return { ok: false, error: "Pictures need a real sign-in." };
  let image: string | null = null;
  let has = false;
  try {
    const clerk = await clerkClient();
    const user = await clerk.users.getUser(who.student.clerkId);
    image = user.imageUrl || null;
    has = user.hasImage;
  } catch (e) {
    console.error("[settings] Clerk picture read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your picture didn't save. Try again in a moment." };
  }
  const photo = has && isPhotoUrl(image) ? image : null;
  const saved = await mergePrefs(who.student.id, { photo });
  if (!saved.ok) return saved;
  const { error } = await portalDb()
    .from("users")
    .update({ avatar_url: image })
    .eq("id", who.student.id);
  if (error) console.error("[settings] avatar save failed:", error.message);
  return { ok: true, photo };
}

// ---------------------------------------------------------------- the test and its date

const testSchema = z
  .object({
    testType: z.enum(TEST_TYPES),
    testDate: z.string().trim().max(10).nullable(),
  })
  .strict();

export async function actionSaveTest(
  input: unknown
): Promise<{ ok: true; testType: TestType; testDate: string | null; summary: string } | Failure> {
  const parsed = testSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick SAT or PSAT, and a date." };
  const who = await ownStudent();
  if (!who.ok) return who;
  const { testType } = parsed.data;
  const testDate = parsed.data.testDate || null;
  const problem = await savedTestDateProblem(testType, testDate);
  if (problem) return { ok: false, error: problem };
  const db = portalDb();
  // a date is never cleared once its SAT day has begun: with no date a package's access stays open
  // (purchase-access.ts), so clearing would reopen a Private or Cohort purchase that has ended. The
  // page offers no clearing; this closes it on the server (review, 2026-12-08).
  if (testDate === null) {
    const { data: was, error: readError } = await db
      .from("users")
      .select("sat_test_date")
      .eq("id", who.student.id)
      .maybeSingle();
    if (readError) return { ok: false, error: "That didn't save. Try again in a moment." };
    const saved = (was as { sat_test_date?: string | null } | null)?.sat_test_date ?? null;
    if (saved && !testDateOpen(saved)) return { ok: false, error: "Pick SAT or PSAT, and a date." };
  }

  const { error } = await db
    .from("users")
    .update({ test_type: testType, sat_test_date: testDate })
    .eq("id", who.student.id);
  if (error) {
    console.error("[account] test save failed:", error.message);
    return { ok: false, error: "That didn't save. Try again in a moment." };
  }
  // a later SAT date makes a package paid late count again: the Practice or Pro plan it kept ends now
  // (package-rules.ts endPlansOnNewDate). A refusal from Stripe leaves the date saved; the founder is
  // told, and the webhook's retry ends it.
  if (testDate && testDateOpen(testDate))
    await endPlansOnNewDate(who.student.clerkId).catch((e: unknown) =>
      console.error("[account] plan end after a new SAT date failed:", e)
    );
  revalidatePath("/dashboard/student", "layout");
  return { ok: true, testType, testDate, summary: describeTest(testType, testDate) };
}

// ---------------------------------------------------------------- a parent's invite

/** Makes a fresh link and code that invite a parent (any older open one stops working). The student
 *  sends the link from their own email; a parent can type the code in the parent portal instead.
 *  The code is shown only now: the database keeps a hash of it, never the code itself. */
export async function actionParentInviteLink(): Promise<
  { ok: true; link: string; code: string } | Failure
> {
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const invite = await createInvite(who.student.id);
    if (!invite.ok)
      return {
        ok: false,
        error: `You've made ${PARENT_INVITE_LIMITS.perDay} invites today. Try again tomorrow, or use the last one you sent.`,
      };
    return {
      ok: true,
      link: `${appUrl()}/join/parent/${invite.token}`,
      code: formatLinkCode(invite.code),
    };
  } catch (e) {
    console.error("[account] parent invite failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "The invite didn't save. Try again in a moment." };
  }
}

/** The adults waiting for this student's yes or no: those who opened the student's invite, and a
 *  parent on the student's paid seat. */
export async function actionParentClaims(): Promise<
  { ok: true; claims: StudentClaim[] } | Failure
> {
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    return { ok: true, claims: await claimsToAnswer(who.student.id) };
  } catch (e) {
    console.error("[account] parent claims read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your invites didn't load. Try again in a moment." };
  }
}

const answerSchema = z
  .object({ inviteId: z.string().uuid(), answer: z.enum(["yes", "no"]) })
  .strict();

const CONFIRM_PROBLEM: Record<string, string> = {
  closed: "This invite was already answered.",
  expired: "This invite expired. Make a new one.",
  unclaimed: "Nobody has opened this invite yet.",
  role: "That account isn't a parent account, so it can't be connected.",
  full: `You already have ${PARENT_INVITE_LIMITS.maxParents} parents connected. Disconnect one first.`,
  missing: "That invite couldn't be found.",
};

/** The student says yes or no to the adult who opened their invite. Only the signed-in student's
 *  own invite can be answered. */
export async function actionAnswerParentClaim(input: unknown): Promise<{ ok: true } | Failure> {
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That invite couldn't be found." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    if (parsed.data.answer === "no") {
      await declineInvite(parsed.data.inviteId, who.student.id);
      return { ok: true };
    }
    const outcome = await confirmInvite(parsed.data.inviteId, who.student.id);
    return outcome === "linked"
      ? { ok: true }
      : { ok: false, error: CONFIRM_PROBLEM[outcome] ?? CONFIRM_PROBLEM.missing };
  } catch (e) {
    console.error("[account] parent confirm failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't work. Try again in a moment." };
  }
}

// ---------------------------------------------------------------- connected parents

/** The parents who can see this student's progress, so the student always knows who they are. */
export async function actionConnectedParents(): Promise<
  { ok: true; parents: { id: string; name: string }[] } | Failure
> {
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    return { ok: true, parents: await connectedParents(who.student.id) };
  } catch (e) {
    console.error("[account] parents read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your parents didn't load. Try again in a moment." };
  }
}

const parentIdSchema = z.object({ parentId: z.string().uuid() }).strict();

/** The student disconnects a parent: they stop seeing the student's progress at once. */
export async function actionDisconnectParent(input: unknown): Promise<{ ok: true } | Failure> {
  const parsed = parentIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That parent couldn't be found." };
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const done = await disconnectParentStudent(parsed.data.parentId, who.student.id);
    return done ? { ok: true } : { ok: false, error: "That parent was already disconnected." };
  } catch (e) {
    console.error("[account] parent disconnect failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't work. Try again in a moment." };
  }
}
