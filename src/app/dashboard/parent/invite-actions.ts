"use server";
/*
 * A parent's invites to their student: make a link, cancel a waiting one, and disconnect a student.
 * The parent is always the signed-in account, read from the session, never from the form. The rules
 * and the threat model are in src/lib/parent/student-invites.ts.
 */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { cancelClaim } from "@/lib/parent/invites";
import {
  LABEL_MAX,
  studentInvitePath,
  STUDENT_INVITE_LIMITS,
} from "@/lib/parent/student-invite-model";
import { requireParentContext } from "@/lib/parent/server";
import { VIEWING_AS } from "@/lib/parent/view";
import {
  cancelStudentInvite,
  createStudentInvite,
  disconnectParentStudent,
} from "@/lib/parent/student-invites";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";

export type MakeLinkResult = { ok: true; path: string } | { ok: false; error: string };

const LIMIT = `You've made ${STUDENT_INVITE_LIMITS.perDay} links today, the most for one day. You can make more tomorrow. A link nobody has used yet still works.`;
const NOT_PARENT = "Only a parent account can send this link.";

const nameSchema = z.string().trim().min(1).max(LABEL_MAX);

/** Makes a fresh link for the parent's student. Called from the plan-finder and the parent portal.
 *  `name`: the student's first name, the parent's own label for it. */
export async function makeStudentInviteAction(name: string): Promise<MakeLinkResult> {
  const named = nameSchema.safeParse(name);
  if (!named.success) return { ok: false, error: "Type your student's first name." };
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) return { ok: false, error: NOT_PARENT };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  if (isImpersonating) return { ok: false, error: VIEWING_AS };
  if ((await resolveEffectiveRole(clerkId)) !== "parent") return { ok: false, error: NOT_PARENT };
  const { data: me } = await untypedAdmin()
    .from("users")
    .select("id")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (!me) return { ok: false, error: NOT_PARENT };
  try {
    const made = await createStudentInvite(me.id as string, named.data);
    if (!made.ok) return { ok: false, error: made.reason === "limit" ? LIMIT : NOT_PARENT };
    return { ok: true, path: studentInvitePath(made.token) };
  } catch (error) {
    console.error("[parent] student invite failed", error);
    return { ok: false, error: "The link didn't save. Try again in a moment." };
  }
}

const idSchema = z.object({ id: z.string().uuid() });

export type InviteResult = { ok: boolean; text: string };

export async function cancelStudentInviteAction(id: string): Promise<InviteResult> {
  const ctx = await requireParentContext();
  if (ctx.viewingAs) return { ok: false, text: VIEWING_AS };
  const parsed = idSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, text: "That request couldn't be found." };
  const done = await cancelStudentInvite(ctx.viewer.userId, parsed.data.id);
  return done
    ? { ok: true, text: "Request canceled" }
    : { ok: false, text: "That request was already answered." };
}

/** Cancels a request that waits for the student's yes. */
export async function cancelClaimAction(id: string): Promise<InviteResult> {
  const ctx = await requireParentContext();
  if (ctx.viewingAs) return { ok: false, text: VIEWING_AS };
  const parsed = idSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, text: "That request couldn't be found." };
  const done = await cancelClaim(ctx.viewer.userId, parsed.data.id);
  return done
    ? { ok: true, text: "Request canceled" }
    : { ok: false, text: "They've already answered." };
}

export async function disconnectStudentAction(id: string): Promise<InviteResult> {
  const ctx = await requireParentContext();
  if (ctx.viewingAs) return { ok: false, text: VIEWING_AS };
  const parsed = idSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, text: "That student couldn't be found." };
  const child = ctx.children.find((c) => c.id === parsed.data.id);
  if (!child) return { ok: false, text: "That student isn't connected to you." };
  await disconnectParentStudent(ctx.viewer.userId, child.id);
  return { ok: true, text: `Disconnected from ${child.firstName}.` };
}
