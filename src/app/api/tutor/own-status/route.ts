// POST /api/tutor/own-status: an outside tutor's status, written from Zoom's transcript the first time it is
// asked for (src/lib/tutor-portal/own-status.ts). Null: no transcript yet, so the draft on the screen stands.
// A route and not a server action, for the reason in ../status/route.ts.
import { after, NextResponse } from "next/server";
import { z } from "zod";
import type { Done } from "@/app/tutor/_portal/actions";
import { fromOurPage } from "@/lib/security/our-page";
import { withinLimit } from "@/lib/security/rate-limit";
import { tutorWriter } from "@/lib/tutor-portal/access";
import { writeOwnStatus } from "@/lib/tutor-portal/own-status";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const input = z.object({ sessionId: z.string().uuid() });
const answer = (body: Done<string | null>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  if (!fromOurPage(req))
    return answer({ ok: false, error: "Open this from your tutor page." }, 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return answer({ ok: false, error: "That session wasn't found." }, 400);
  try {
    const caller = await tutorWriter();
    if (typeof caller === "string") return answer({ ok: false, error: caller }, 403);
    if (caller.kind !== "affiliate" || !(await withinLimit("ai", caller.clerkId)))
      return answer({ ok: true, value: null });
    const work = writeOwnStatus(caller, parsed.data.sessionId);
    // written once a session, ever: a tutor who leaves the page must not lose that one
    after(() => work.catch(() => null));
    return answer({ ok: true, value: await work });
  } catch (error) {
    // the error is named, never quoted: it may hold what was said in the session
    console.error("[tutor] own status failed:", error instanceof Error ? error.name : "unknown");
    return answer({ ok: true, value: null });
  }
}
