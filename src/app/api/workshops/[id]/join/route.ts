// GET /api/workshops/<id>/join: the Join button of a workshop. It notes the student's first press, which is what
// makes up a missed class for the guarantee (src/lib/guarantee/make-up.ts), and opens the meeting. Only for a
// student whose plan has workshops, with a saved spot, from half an hour before it starts until it ends. Anyone
// else is sent back to their Library, where the workshop says what it needs.
import { NextResponse } from "next/server";
import { z } from "zod";
import { joinOpen } from "@/lib/student/calendar";
import { loadStudentContext } from "@/lib/student/context";
import { canUse } from "@/lib/student/plan-gate";
import { untypedAdmin } from "@/lib/school/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const to = (url: string | URL) =>
  NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const back = new URL("/dashboard/student?page=library", req.url);
  const id = z
    .string()
    .uuid()
    .safeParse((await params).id);
  if (!id.success) return to(back);
  const ctx = await loadStudentContext();
  if (!canUse(ctx.plan, "live:workshops")) return to(back);

  const db = untypedAdmin();
  const [event, spot] = await Promise.all([
    db
      .from("live_events")
      .select("starts_at, ends_at, cancelled_at, join_url")
      .eq("id", id.data)
      .eq("kind", "workshop")
      .maybeSingle(),
    db
      .from("live_event_rsvps")
      .select("joined_at")
      .eq("event_id", id.data)
      .eq("user_id", ctx.userId)
      .maybeSingle(),
  ]);
  const row = event.data as {
    starts_at: string;
    ends_at: string;
    cancelled_at: string | null;
    join_url: string | null;
  } | null;
  if (
    !row?.join_url?.startsWith("https://") ||
    row.cancelled_at ||
    !spot.data ||
    !joinOpen(row.starts_at, row.ends_at, Date.now())
  )
    return to(back);

  // an admin looking through the student's eyes opens the meeting and changes nothing
  if (!ctx.isImpersonating && !(spot.data as { joined_at: string | null }).joined_at) {
    const note = () =>
      db
        .from("live_event_rsvps")
        .update({ joined_at: new Date().toISOString() })
        .eq("event_id", id.data)
        .eq("user_id", ctx.userId)
        .is("joined_at", null);
    let { error } = await note();
    if (error) ({ error } = await note());
    // the workshop matters more than the note: they go in either way
    if (error) console.error("[workshops] a join was not noted", error.message);
  }
  return to(row.join_url);
}
