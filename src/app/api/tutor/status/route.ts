// POST /api/tutor/status: the draft of a Private session's status (src/lib/tutor-portal/status-server.ts):
// the kept one, or one written now, which may wait on the AI for a minute or two. A route and not a server
// action: actions run one at a time, so Send, Start and every other press waited behind it (found
// December 27, 2026). Reads the tutor again and answers only for a session of theirs.
import { after, NextResponse } from "next/server";
import { z } from "zod";
import type { Done } from "@/app/tutor/_portal/actions";
import { fromOurPage } from "@/lib/security/our-page";
import { withinLimit } from "@/lib/security/rate-limit";
import { ownsBooking, tutorCaller } from "@/lib/tutor-portal/access";
import { buildStatusDraft, type StatusDraft } from "@/lib/tutor-portal/status-server";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const input = z.object({
  bookingId: z.string().uuid(),
  reviewed: z.number().int().min(0).max(200).optional(),
  /** Write the draft again from what is known now, over the kept one. */
  fresh: z.boolean().optional(),
});
const answer = (body: Done<StatusDraft>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const no = (error: string, status: number) => answer({ ok: false, error }, status);

export async function POST(req: Request) {
  if (!fromOurPage(req)) return no("Open this from your tutor page.", 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("That session wasn't found.", 400);
  const { bookingId, reviewed = 0, fresh = false } = parsed.data;
  try {
    const caller = await tutorCaller();
    if (!caller) return no("Sign in as a tutor to see this.", 401);
    if (!(await withinLimit("ai", caller.clerkId)))
      return no("That was a lot at once. Wait a minute, then try again.", 429);
    const booking = await ownsBooking(caller, bookingId);
    if (!booking) return no("This session isn't one of yours.", 403);
    // an admin only viewing reads the kept draft and never replaces it
    const work = buildStatusDraft(caller, bookingId, booking, reviewed, {
      fresh: fresh && !caller.readOnly,
    });
    // a tutor who leaves the page still finds it written, and it is paid for once
    after(() => work.catch(() => null));
    const draft = await work;
    return draft ? answer({ ok: true, value: draft }) : no("That student wasn't found.", 404);
  } catch (error) {
    // the error is named, never quoted: it may hold what was said in the session
    console.error("[tutor] status draft failed:", error instanceof Error ? error.name : "unknown");
    return no("The status wasn't written. Try again.", 500);
  }
}
