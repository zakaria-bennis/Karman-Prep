"use server";

// Marks a question a student reported as dealt with. Writes only flagged_questions (the report),
// never the question itself. Zod first, then the real admin role. The page that pressed reads itself
// again, so nothing is revalidated here.
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { logAdmin } from "@/lib/admin/portal/activity";
import { loadAsStudent, type Shown } from "@/lib/admin/portal/as-student";
import { adb } from "@/lib/admin/portal/db";

const schema = z.object({ reportId: z.string().uuid() });

type Settled = { ok: true; message: string } | { ok: false; error: string };

/** For Today, which keeps its own line of what was settled there (today-actions.ts). */
export async function resolveStudentReport(input: unknown): Promise<Settled> {
  return settle(input, false);
}

/** The same from the Reports page, written in the founder's log here. */
export async function dealWithReport(input: unknown): Promise<Settled> {
  return settle(input, true);
}

async function settle(input: unknown, log: boolean): Promise<Settled> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: "That report was not found." };
  try {
    const admin = await requireAdmin();
    // one that is dealt with already keeps who did it and when
    const { data, error } = await adb()
      .from("flagged_questions")
      .update({ resolved: true, resolved_by: admin.clerkId, resolved_at: new Date().toISOString() })
      .eq("id", v.data.reportId)
      .eq("resolved", false)
      .select("question_id");
    if (error) return { ok: false, error: "It could not be marked as dealt with." };
    const told = data?.[0] as { question_id: string } | undefined;
    if (log && told)
      await logAdmin(
        admin,
        "report dealt with",
        `question:${told.question_id}`,
        "Dealt with a reported question"
      );
    return { ok: true, message: "Marked as dealt with." };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    return { ok: false, error: "It could not be marked as dealt with." };
  }
}

/** A bank question as the student sees it, read when a row opens. Null when refused or gone. */
export async function questionAsStudent(input: unknown): Promise<Shown | null> {
  const v = z.object({ questionId: z.guid() }).safeParse(input);
  if (!v.success) return null;
  try {
    await requireAdmin();
    return await loadAsStudent(v.data.questionId);
  } catch (err) {
    if (!(err instanceof AdminRequiredError)) console.error("[admin/reports]", err);
    return null;
  }
}
