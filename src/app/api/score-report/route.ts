// ============================================================
// POST /api/score-report   multipart form-data: { file, kind, seat? }
//
// A College Board score report PDF (src/lib/score-reports). PDF only, up to 10 MB, kept in the
// private score-reports bucket and tied to the student (or to the paid seat, before the student
// has an account). The check runs before the answer: the student gets back only that it was
// received and the scores that were read, never the verdict.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { looksLikePdf } from "@/lib/scholarship/pdf-read";
import { SCORE_REPORT } from "@/lib/score-reports/copy";
import { MAX_REPORT_BYTES, REPORT_KINDS } from "@/lib/score-reports/rules";
import { ownerFor, saveReport } from "@/lib/score-reports/store";
import { clientIp, withinLimit } from "@/lib/security/rate-limit";

const fieldsSchema = z
  .object({
    kind: z.enum(REPORT_KINDS),
    seat: z.string().uuid().optional(),
  })
  .strict();

const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  // Claude reads every report, so one visitor cannot send a stream of them
  if (!(await withinLimit("ai", clientIp(req.headers))))
    return refuse("Too many uploads. Wait a minute and try again.", 429);
  const form = await req.formData().catch(() => null);
  if (!form) return refuse("Send the PDF as a file.");
  const fields = fieldsSchema.safeParse({
    kind: form.get("kind") ?? undefined,
    seat: form.get("seat") || undefined,
  });
  if (!fields.success) return refuse("Something was missing. Try again.");

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return refuse("Choose your score report PDF.");
  if (file.size > MAX_REPORT_BYTES)
    return refuse("That file is over 10 MB. Upload the PDF itself.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLikePdf(bytes)) return refuse("That isn't a PDF. Upload the PDF from College Board.");

  const who = await ownerFor(fields.data.seat);
  if (!who.ok)
    return refuse(
      who.error === "plan"
        ? "Score reports are for Cohort, Private and Pro students."
        : "Sign in again to upload.",
      who.error === "plan" ? 403 : 401
    );

  // and one student (or one seat's link) cannot send a stream of them from many addresses
  const { studentClerkId, reservationId } = who.owner;
  if (!(await withinLimit("form", `report:${reservationId ?? studentClerkId}`)))
    return refuse("Too many uploads. Wait a minute and try again.", 429);

  // the student has an account: the report after the test comes from them
  if (who.owner.beforeOnly && fields.data.kind === "after")
    return refuse(SCORE_REPORT.upload.signIn.send, 403);

  // after the plan, only the report that claims the guarantee goes in, not a starting one
  if (who.owner.afterOnly && fields.data.kind === "before")
    return refuse("Score reports are for Cohort, Private and Pro students.", 403);

  const saved = await saveReport({
    owner: who.owner,
    kind: fields.data.kind,
    bytes,
    fileName: file.name || "score-report.pdf",
  });
  if (!saved.ok) return refuse("That didn't upload. Try again in a moment.", 500);
  return NextResponse.json({ report: saved.report });
}
