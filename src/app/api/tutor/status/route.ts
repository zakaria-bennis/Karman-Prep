// ============================================================
// POST /api/tutor/status: the slow parts of a status after a session (src/lib/tutor-portal/status-asks.ts).
//   { ask: "draft" }        the draft, written by the AI when there is a key
//   { ask: "transcript" }   the session's transcript, from the tutor's own Zoom or Fireflies
//   { ask: "own" }          an outside tutor's status, from Zoom's transcript
// A route and not a server action: Next.js runs a page's actions one at a time, so a draft that takes a
// minute held up Send, Start and every other press in the portal for as long.
// ============================================================
import { NextResponse } from "next/server";
import type { Done } from "@/app/tutor/_portal/actions";
import { fromOurPage } from "@/lib/security/our-page";
import { draftFor, fetchTranscript, ownStatusFor, statusAsk } from "@/lib/tutor-portal/status-asks";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const answer = (body: Done<unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  if (!fromOurPage(req)) return answer({ ok: false, error: "That didn't work. Try again." }, 403);
  const asked = statusAsk.safeParse(await req.json().catch(() => null));
  if (!asked.success) return answer({ ok: false, error: "That session wasn't found." }, 400);
  try {
    const input = asked.data;
    if (input.ask === "draft") return answer(await draftFor(input));
    if (input.ask === "transcript") return answer(await fetchTranscript(input));
    return answer(await ownStatusFor(input));
  } catch (error) {
    // the error is named, never quoted: it may hold what was said in the session
    console.error("[tutor] status failed:", error instanceof Error ? error.name : "unknown");
    return answer({ ok: false, error: "That didn't work. Try again in a moment." }, 500);
  }
}
