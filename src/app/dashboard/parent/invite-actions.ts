"use server";
/*
 * A parent's invites to their student: make a link, cancel a waiting one, and disconnect a student.
 * The parent is always the signed-in account, read from the session, never from the form. The rules
 * and the threat model are in src/lib/parent/student-invites.ts.
 */
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { studentInvitePath } from "@/lib/parent/student-invite-model";
import { requireParentContext } from "@/lib/parent/server";
import {
  cancelStudentInvite,
  createStudentInvite,
  disconnectParentStudent,
} from "@/lib/parent/student-invites";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";

export type MakeLinkResult = { ok: true; path: string } | { ok: false; error: string };

const LIMIT = "You've made 10 links today. Try again tomorrow, or use one you already sent.";
const NOT_PARENT = "Only a parent account can send this link.";

/** Makes a fresh link for the parent's student. Called from the plan-finder and the parent portal.
 *  Takes no input: there is nothing for a caller to choose. */
export async function makeStudentInviteAction(): Promise<MakeLinkResult> {
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) return { ok: false, error: NOT_PARENT };
  const { clerkId } = await resolveEffectiveClerkId(realUserId);
  if ((await resolveEffectiveRole(clerkId)) !== "parent") return { ok: false, error: NOT_PARENT };
  const { data: me } = await untypedAdmin()
    .from("users")
    .select("id")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (!me) return { ok: false, error: NOT_PARENT };
  try {
    const made = await createStudentInvite(me.id as string);
    if (!made.ok) return { ok: false, error: made.reason === "limit" ? LIMIT : NOT_PARENT };
    return { ok: true, path: studentInvitePath(made.token) };
  } catch (error) {
    console.error("[parent] student invite failed", error);
    return { ok: false, error: "The link didn't save. Try again in a moment." };
  }
}

const LINK_PAGE = "/dashboard/parent/link";
const idSchema = z.object({ id: z.string().uuid() });

function back(key: "done" | "error", message: string): never {
  redirect(`${LINK_PAGE}?${key}=${encodeURIComponent(message)}`);
}

export async function cancelStudentInviteAction(formData: FormData) {
  const ctx = await requireParentContext();
  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) back("error", "That link couldn't be found.");
  const done = await cancelStudentInvite(ctx.viewer.userId, parsed.data.id);
  back(
    done ? "done" : "error",
    done ? "Link cancelled. It no longer works." : "That link was already closed."
  );
}

export async function disconnectStudentAction(formData: FormData) {
  const ctx = await requireParentContext();
  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) back("error", "That student couldn't be found.");
  const child = ctx.children.find((c) => c.id === parsed.data.id);
  if (!child) back("error", "That student isn't connected to you.");
  await disconnectParentStudent(ctx.viewer.userId, child.id);
  back("done", `Disconnected from ${child.firstName}.`);
}
