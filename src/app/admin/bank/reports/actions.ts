"use server";

// Marks a reported question as dealt with, and brings a report back. Writes only the report,
// never the question itself. Zod first, then the real admin role. The page that pressed reads itself
// again, so nothing is revalidated here.
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { SETTLED, logAdmin, settledAt, unsettle, type OnlyKept } from "@/lib/admin/portal/activity";
import { GENERATED } from "@/lib/admin/portal/reports";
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

/** The same for a generated question's report, which the founder's log keeps (lib/admin/portal/reports.ts). */
export async function dealWithGenerated(input: unknown): Promise<Settled> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: "That report was not found." };
  try {
    const admin = await requireAdmin();
    const subject = `${GENERATED}${v.data.reportId}`;
    // a second press leaves the line of the first
    if (!(await settledAt()).has(subject)) {
      const kept = await logAdmin(admin, SETTLED, subject, "Dealt with a reported question");
      if (!kept) return { ok: false, error: "It could not be marked as dealt with." };
    }
    return { ok: true, message: "Marked as dealt with." };
  } catch (err) {
    return refused(err, "It could not be marked as dealt with.");
  }
}

const back = schema.extend({ kind: z.enum(["student", "import", "generated"]) });

/** A report that was dealt with waits on him again, however long ago that was. */
export async function bringReportBack(input: unknown): Promise<Settled> {
  const v = back.safeParse(input);
  if (!v.success) return { ok: false, error: "That report was not found." };
  const { kind, reportId } = v.data;
  const NOT = "It could not be brought back.";
  try {
    const admin = await requireAdmin();
    if (kind === "generated") {
      if (!(await unsettle(`${GENERATED}${reportId}`))) return { ok: false, error: NOT };
    } else {
      const { error } = await (kind === "student"
        ? adb()
            .from("flagged_questions")
            .update({ resolved: false, resolved_by: null, resolved_at: null })
            .eq("id", reportId)
        : adb()
            .from("question_import_flags")
            .update({ status: "open", resolved_at: null })
            .eq("id", reportId));
      if (error?.code === "23505")
        return { ok: false, error: "The question is flagged again already, for the same reason." };
      if (error) return { ok: false, error: NOT };
    }
    await logAdmin(
      admin,
      "report brought back" satisfies OnlyKept,
      `report:${reportId}`,
      "Brought back a reported question"
    );
    return { ok: true, message: "Back on the list." };
  } catch (err) {
    return refused(err, NOT);
  }
}

function refused(err: unknown, words: string): Settled {
  if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
  console.error("[admin/reports]", err);
  return { ok: false, error: words };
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
