// ============================================================
// POST /api/play/exam: submits an exam's module, or saves its answers as the page goes away (`save`: a
// server action does not outlive its page). The same submit and save as the actions (exam-actions.ts), with
// its own checks (a student, Zod, their own exam); only the way in differs: Next.js runs a page's actions
// one at a time, so a submit sent again would wait behind one the network never answers.
// ============================================================

import { NextResponse } from "next/server";
import { z } from "zod";
import { actionExamSave, actionExamSubmit } from "@/app/learn/exam-actions";

export const dynamic = "force-dynamic";

const submitSchema = z
  .object({
    sittingId: z.string(),
    module: z.string(),
    // checked answer by answer in the action
    answers: z.array(z.unknown()),
    timeUp: z.boolean().optional(),
    save: z.literal(true).optional(),
  })
  .strict();

const answer = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const refused = { ok: false, error: "We could not finish that." };

export async function POST(req: Request) {
  // only our own pages may submit (a form on another site sends its cookies too)
  const from = req.headers.get("origin");
  const host = req.headers.get("host") ?? new URL(req.url).host;
  if (from && from.replace(/^https?:\/\//, "") !== host) return answer(refused, 403);
  const asked = submitSchema.safeParse(await req.json().catch(() => null));
  if (!asked.success) return answer(refused, 400);
  const { sittingId, module, answers, timeUp, save } = asked.data;
  if (save) return answer(await actionExamSave({ sittingId, module, answers }));
  return answer(await actionExamSubmit({ sittingId, module, answers, timeUp }));
}
