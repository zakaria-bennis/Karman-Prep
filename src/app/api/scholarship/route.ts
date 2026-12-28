// ============================================================
// POST /api/scholarship   multipart form-data: { cohortId, declaredTotalScore, declaredTestDate, confirm, report }
//
// A Cohort student's official SAT score report (Settings, Scholarship): the PDF itself, up to 10 MB, with
// the score and date they read on it. The rules and the check are the scholarship's own
// (src/lib/scholarship/). A route and not a server action: Next.js runs a page's actions one at a time, so
// on a slow phone the upload held up every answer the student gave after it.
// ============================================================
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { ownStudent } from "@/lib/portal/own-student";
import { reportFileSchema, submitClaimFieldsSchema } from "@/lib/scholarship/schemas";
import { ScholarshipError, submitClaim, type ActionResult } from "@/lib/scholarship/service";
import { StorageUnavailableError } from "@/lib/scholarship/storage";
import { fromOurPage } from "@/lib/security/our-page";
import { withinLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const NOT_NOW = "The upload didn't go through. Try again in a minute.";
const answer = (body: ActionResult, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const refuse = (error: string, status = 400) => answer({ ok: false, error }, status);

export async function POST(req: Request) {
  if (!fromOurPage(req)) return refuse(NOT_NOW, 403);
  const who = await ownStudent();
  if (!who.ok) return answer(who, 401);
  // each upload keeps a file
  if (!(await withinLimit("form", who.student.clerkId))) return refuse(NOT_NOW, 429);

  const form = await req.formData().catch(() => null);
  if (!form) return refuse(NOT_NOW);
  const fields = submitClaimFieldsSchema.safeParse({
    cohortId: form.get("cohortId"),
    declaredTotalScore: form.get("declaredTotalScore"),
    declaredTestDate: form.get("declaredTestDate"),
  });
  if (!fields.success) return refuse(fields.error.issues[0]?.message ?? "Check the form.");
  const file = reportFileSchema.safeParse(form.get("report"));
  if (!file.success) return refuse(file.error.issues[0]?.message ?? "Choose a PDF.");
  if (form.get("confirm") !== "on")
    return refuse("Tick the box to say this is your official report.");

  try {
    await submitClaim({
      clerkId: who.student.clerkId,
      ...fields.data,
      fileName: file.data.name,
      bytes: new Uint8Array(await file.data.arrayBuffer()),
    });
    revalidatePath("/admin/scholarship");
    return answer({ ok: true });
  } catch (err) {
    if (err instanceof ScholarshipError || err instanceof StorageUnavailableError)
      return refuse(err.message);
    console.error("[scholarship] submit failed", err);
    return refuse(NOT_NOW, 500);
  }
}
