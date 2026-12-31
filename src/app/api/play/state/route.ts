// ============================================================
// GET /api/play/state?what=...: what a portal page reads when it opens (the Streak saver offer, an
// endless scope's best run, a time trial's standing, a skill set's Second chances). These were
// server actions; Next.js runs a page's actions one at a time, so a Start tapped while one was still
// reading waited behind it (start speed, 2026-12-04). A GET is not queued.
//
// The same checks as the actions: a signed-in student (or admin), the scope checked with Zod.
// Reads only; never cached.
// ============================================================

import { NextResponse } from "next/server";
import { z } from "zod";
import { scopeSchema, trialScopeSchema } from "@/lib/play/scope-schema";
import { readForPage, type PageRead } from "@/lib/play/server/page-reads";
import { studentId } from "@/lib/play/server/student-id";

export const dynamic = "force-dynamic";

const readSchema: z.ZodType<PageRead> = z.discriminatedUnion("what", [
  z.object({ what: z.literal("saver-offer") }).strict(),
  z.object({ what: z.literal("second-chances") }).strict(),
  z.object({ what: z.literal("class-practice") }).strict(),
  z.object({ what: z.literal("endless-best"), scope: scopeSchema }).strict(),
  z.object({ what: z.literal("trial-standing"), scope: trialScopeSchema }).strict(),
]);

const NO_STORE = { "Cache-Control": "private, no-store" };
const answer = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: NO_STORE });

/** The query as the schema reads it: `scope` is JSON. */
function queryOf(url: URL): unknown {
  const query: Record<string, unknown> = Object.fromEntries(url.searchParams);
  if (typeof query.scope === "string") {
    if (query.scope.length > 400) return null;
    try {
      query.scope = JSON.parse(query.scope);
    } catch {
      return null;
    }
  }
  return query;
}

export async function GET(req: Request) {
  const read = readSchema.safeParse(queryOf(new URL(req.url)));
  if (!read.success) return answer({ ok: false, error: "We could not finish that." }, 400);
  let id: string;
  try {
    id = await studentId();
  } catch {
    return answer({ ok: false, error: "Sign in with a student account to practice." }, 401);
  }
  try {
    return answer({ ok: true, value: await readForPage(id, read.data) });
  } catch (error) {
    console.error("[play state]", error instanceof Error ? error.message : "");
    return answer({ ok: false, error: "We could not finish that. Try again." }, 500);
  }
}
