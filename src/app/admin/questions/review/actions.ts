"use server";

/*
 * What is decided on an imported question. Reject keeps a copy in Rejected (rejected_questions), which can put it
 * back, and archives one that students have answered (src/lib/admin/reject-questions.ts); before 2027-01 this page deleted for good while its own Rejected list stayed at nought. Each press writes one
 * line in the founder's log, after the act: a log that fails never makes the act look failed.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin-guard";
import { rejectQuestions } from "@/lib/admin/reject-questions";
import { logByClerk } from "@/lib/admin/portal/act-log";
import { acceptFlaggedQuestion } from "@/lib/supabase/queries/quiz";

const Reject = z.object({ ids: z.array(z.string().uuid()).min(1).max(500) });
const Accept = z.object({ id: z.string().uuid(), nodeId: z.string().min(1).max(120).nullable() });

const FAIL = "That did not go through. Try again.";
const questions = (n: number) => `${n} imported ${n === 1 ? "question" : "questions"}`;
const again = () => {
  for (const p of ["review", "rejected", "preview"]) revalidatePath(`/admin/questions/${p}`);
};

/** `done`: the ones that are out of the bank now, whether this press took them out or they were gone already. */
export async function rejectImported(
  raw: unknown
): Promise<{ ok: true; done: string[]; say: string } | { ok: false; error: string }> {
  const input = Reject.safeParse(raw);
  if (!input.success) return { ok: false, error: FAIL };
  const admin = await requireAdmin();
  const ids = [...new Set(input.data.ids)];
  try {
    const { done, binned, archived, say } = await rejectQuestions(ids, { clerkId: admin.clerkId });
    const did = [
      binned && `Rejected ${questions(binned)}`,
      archived && `Archived ${questions(archived)}`,
    ].filter(Boolean);
    if (did.length)
      await logByClerk(
        admin.clerkId,
        "question deleted",
        ids.length === 1 ? `question:${ids[0]}` : "question:many",
        did.join(". ")
      );
    again();
    return { ok: true, done, say };
  } catch (err) {
    console.error("[admin] could not reject", err instanceof Error ? err.message : err);
    return { ok: false, error: FAIL };
  }
}

/** With a lesson it goes to students there; without one it is in the bank, for practice by its skill. */
export async function acceptImported(
  raw: unknown
): Promise<{ ok: true; reaches: boolean } | { ok: false; error: string }> {
  const input = Accept.safeParse(raw);
  if (!input.success) return { ok: false, error: FAIL };
  const admin = await requireAdmin();
  const { id, nodeId } = input.data;
  let reaches: boolean;
  try {
    ({ reaches } = await acceptFlaggedQuestion(id, { nodeId }));
  } catch (err) {
    console.error("[admin] could not accept", err instanceof Error ? err.message : err);
    return { ok: false, error: FAIL };
  }
  await logByClerk(
    admin.clerkId,
    "questions accepted",
    `question:${id}`,
    nodeId ? "Accepted an imported question into a lesson" : "Accepted an imported question"
  );
  revalidatePath("/admin/questions/review");
  if (nodeId) revalidatePath(`/admin/curriculum/${nodeId}`);
  return { ok: true, reaches };
}
