// ============================================================
// POST /api/play/start: opens an activity, for the portal to have it ready before Start is pressed
// (founder, 2026-12-22: "it's never the case that we encounter the loading screens"). The same starts as
// the actions in src/app/learn/play-actions.ts, with their own checks (a student, Zod, the pace); only the
// way in differs: Next.js runs a page's actions one at a time, so a start made ahead as an action would
// hold up whatever the student pressed meanwhile.
// ============================================================

import { NextResponse } from "next/server";
import { z } from "zod";
import {
  actionChallengeToday,
  actionDailyMix,
  actionStartDomainQuiz,
  actionStartEndless,
  actionStartReview,
  actionStartSkillSet,
  actionStartTrial,
} from "@/app/learn/play-actions";
import { scopeSchema, skill72IdSchema, trialScopeSchema } from "@/lib/play/scope-schema";

export const dynamic = "force-dynamic";

const startSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("set"),
      skillId: skill72IdSchema,
      aim: z.enum(["easier", "harder"]).optional(),
    })
    .strict(),
  z.object({ kind: z.literal("domain"), domainId: z.string().min(1).max(60) }).strict(),
  z.object({ kind: z.literal("endless"), scope: scopeSchema }).strict(),
  z.object({ kind: z.literal("trial"), scope: trialScopeSchema }).strict(),
  z
    .object({
      kind: z.literal("review"),
      skillId: skill72IdSchema.optional(),
      homeworkId: z.string().uuid().optional(),
      classWork: z.string().uuid().optional(),
    })
    .strict(),
  // `timeZone` is what a portal open since before 2026-12-22 still sends: not used, the day is Central
  z.object({ kind: z.literal("daily"), timeZone: z.string().max(64).optional() }).strict(),
  z.object({ kind: z.literal("challenge") }).strict(),
]);
export type StartAhead = z.infer<typeof startSchema>;

function start(asked: StartAhead) {
  switch (asked.kind) {
    case "set":
      return actionStartSkillSet({ skillId: asked.skillId, aim: asked.aim });
    case "domain":
      return actionStartDomainQuiz({ domainId: asked.domainId });
    case "endless":
      return actionStartEndless({ scope: asked.scope });
    case "trial":
      // its clock waits for Start
      return actionStartTrial({ scope: asked.scope, wait: true });
    case "review":
      return actionStartReview({
        skillId: asked.skillId,
        homeworkId: asked.homeworkId,
        classWork: asked.classWork,
      });
    case "daily":
      return actionDailyMix();
    case "challenge":
      return actionChallengeToday();
  }
}

const answer = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  // a start writes a run, so only our own pages may ask (a form on another site sends its cookies too)
  const from = req.headers.get("origin");
  const host = req.headers.get("host") ?? new URL(req.url).host;
  if (from && from.replace(/^https?:\/\//, "") !== host)
    return answer({ ok: false, error: "We could not finish that." }, 403);
  const asked = startSchema.safeParse(await req.json().catch(() => null));
  if (!asked.success) return answer({ ok: false, error: "We could not finish that." }, 400);
  return answer(await start(asked.data));
}
