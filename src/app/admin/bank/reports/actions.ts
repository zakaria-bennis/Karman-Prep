"use server";

// Marks a question a student reported as dealt with. Writes only flagged_questions (the report),
// never the question itself. Zod first, then the real admin role.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { adb } from "@/lib/admin/portal/db";

const schema = z.object({ reportId: z.string().uuid() });

export async function resolveStudentReport(
  input: unknown
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: "That report was not found." };
  try {
    const admin = await requireAdmin();
    const { error } = await adb()
      .from("flagged_questions")
      .update({ resolved: true, resolved_by: admin.clerkId, resolved_at: new Date().toISOString() })
      .eq("id", v.data.reportId);
    if (error) return { ok: false, error: "It could not be marked as dealt with." };
    revalidatePath("/admin/bank", "layout");
    return { ok: true, message: "Marked as dealt with." };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    return { ok: false, error: "It could not be marked as dealt with." };
  }
}
