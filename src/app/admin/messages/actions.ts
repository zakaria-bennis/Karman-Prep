"use server";

// Answering a family (Leads, Messages, and Today): send a reply, mark their messages handled, and ask
// the assistant to read again or redraft. Zod first, then the real admin role. Only Send posts a
// message, and only a person presses it: the assistant drafts, never sends (founder, 2026-11-12).
// Nothing is revalidated here: these pages are read fresh every time, and the screen that pressed asks
// for them again itself. Doing it here would hold the answer until the whole page was drawn.
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { logAdmin } from "@/lib/admin/portal/activity";
import { claudeAssistant } from "@/lib/message-assistant/claude";
import {
  discardDraft,
  isAssistantOn,
  readFamily,
  sendStaffReply,
} from "@/lib/message-assistant/server";
import { familyNames, isLinkedFamily, markFamilyHandled } from "@/lib/parent/messages";
import { untypedAdmin } from "@/lib/school/db";
import { supportDone } from "@/lib/tutor-parent/server";

export type MessageResult = { ok: true; message: string } | { ok: false; error: string };

class Refused extends Error {}

async function run<S extends z.ZodType>(
  schema: S,
  input: unknown,
  work: (v: z.output<S>, admin: AdminUser) => Promise<string>
): Promise<MessageResult> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the reply." };
  try {
    const admin = await requireAdmin();
    const message = await work(v.data, admin);
    return { ok: true, message };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof Refused) return { ok: false, error: err.message };
    console.error("[admin/messages]", err instanceof Error ? err.message : err);
    return { ok: false, error: "That did not go through. Try again." };
  }
}

const family = z.object({
  parentId: z.string().uuid("Unknown family."),
  studentId: z.string().uuid("Unknown family."),
});

const replyInput = family.extend({
  body: z
    .string()
    .transform((s) => s.replace(/\r\n/g, "\n").trim())
    .pipe(z.string().min(1, "Write the reply first.").max(4000, "Keep it under 4,000 letters.")),
  draftId: z.string().uuid().nullish(),
});

/** Sends a reply, written by him or edited from the assistant's draft. */
export async function sendReply(input: unknown): Promise<MessageResult> {
  return run(replyInput, input, async (v, admin) => {
    if (!(await isLinkedFamily(v.parentId, v.studentId)))
      throw new Refused("That family isn't linked.");
    await sendStaffReply({
      parentUserId: v.parentId,
      studentUserId: v.studentId,
      staffUserId: admin.userId,
      body: v.body,
      draftId: v.draftId ?? null,
    });
    await supportDone(v.parentId, v.studentId);
    const names = await familyNames(v.parentId, v.studentId);
    await logAdmin(
      admin,
      "replied",
      `message:${v.parentId}:${v.studentId}`,
      `Answered ${names.parent}`
    );
    return "Sent.";
  });
}

export async function markHandled(input: unknown): Promise<MessageResult> {
  return run(family, input, async (v, admin) => {
    await Promise.all([
      markFamilyHandled(v.parentId, v.studentId),
      supportDone(v.parentId, v.studentId),
    ]);
    const names = await familyNames(v.parentId, v.studentId);
    await logAdmin(
      admin,
      "message handled",
      `message:${v.parentId}:${v.studentId}`,
      `Handled ${names.parent}'s message`
    );
    return "Marked handled.";
  });
}

const redraftInput = family.extend({
  instruction: z.string().trim().max(2000, "Keep it under 2,000 letters.").optional(),
});

/** Asks the assistant to read the conversation again and draft, optionally with what to say. */
export async function redraft(input: unknown): Promise<MessageResult> {
  return run(redraftInput, input, async (v, admin) => {
    if (!isAssistantOn()) throw new Refused("The assistant is switched off.");
    const { data } = await untypedAdmin()
      .from("users")
      .select("first_name")
      .eq("id", admin.userId)
      .maybeSingle();
    const { draftId } = await readFamily(v.parentId, v.studentId, {
      client: claudeAssistant(),
      force: true,
      instruction: v.instruction || null,
      requestedByUserId: admin.userId,
      senderFirstName: (data as { first_name: string | null } | null)?.first_name ?? null,
    });
    if (!draftId) throw new Refused("It had nothing to suggest this time. Write it yourself.");
    return "A new draft is ready.";
  });
}

export async function putDraftAway(input: unknown): Promise<MessageResult> {
  return run(family.extend({ draftId: z.string().uuid() }), input, async (v) => {
    await discardDraft(v.draftId, v.parentId, v.studentId);
    return "Draft put away.";
  });
}
