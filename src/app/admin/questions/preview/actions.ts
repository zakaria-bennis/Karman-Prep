"use server";

/* What the preview page does to a question beside approving and flagging it. One line in the log after each act. */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { bringBackQuestion, rejectQuestions, type TakenOut } from "@/lib/admin/reject-questions";
import { logByClerk } from "@/lib/admin/portal/act-log";
import { requireAdmin } from "@/lib/auth/admin-guard";

const Reject = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  reason: z.string().trim().max(2000).optional(),
});
const Back = z.object({ id: z.string().uuid() });

const again = () => {
  for (const p of ["preview", "review", "rejected"]) revalidatePath(`/admin/questions/${p}`);
};

export async function rejectPreviewed(raw: unknown): Promise<TakenOut> {
  const { ids, reason } = Reject.parse(raw);
  const admin = await requireAdmin();
  const r = await rejectQuestions(ids, { clerkId: admin.clerkId, reason: reason || undefined });
  const subject = ids.length === 1 ? `question:${ids[0]}` : "question:many";
  const many = (n: number) => `${n} ${n === 1 ? "question" : "questions"}`;
  const why = reason ? `. Why: ${reason}` : "";
  const did = [
    r.binned && `Rejected ${many(r.binned)}`,
    r.archived && `Archived ${many(r.archived)}`,
  ].filter(Boolean);
  if (did.length)
    await logByClerk(admin.clerkId, "question deleted", subject, did.join(". ") + why);
  again();
  return r;
}

export async function bringBack(raw: unknown): Promise<void> {
  const { id } = Back.parse(raw);
  const admin = await requireAdmin();
  await bringBackQuestion(id);
  await logByClerk(
    admin.clerkId,
    "questions accepted",
    `question:${id}`,
    "Brought a question back from the archive"
  );
  again();
}
