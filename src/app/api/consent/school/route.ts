// GET /api/consent/school: did this signed-in person come through a school? Asked in the browser before
// PostHog may run (components/analytics/PostHogGate.tsx). On any doubt the answer is an error, and it does not.
import { NextResponse } from "next/server";
import { safeAuth } from "@/lib/auth/dev-auth";
import { untypedAdmin } from "@/lib/school/db";

export const dynamic = "force-dynamic";
const said = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET() {
  try {
    const { userId } = await safeAuth();
    if (!userId) return said({ school: false });
    const { data: me, error } = await untypedAdmin()
      .from("users")
      .select("id")
      .eq("clerk_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!me) return said({ school: false });
    const [seats, staff] = await Promise.all([
      untypedAdmin()
        .from("school_seats")
        .select("id")
        .eq("student_user_id", me.id)
        .is("removed_at", null)
        .limit(1),
      untypedAdmin().from("school_members").select("user_id").eq("user_id", me.id).limit(1),
    ]);
    if (seats.error || staff.error) throw seats.error ?? staff.error;
    return said({ school: seats.data.length + staff.data.length > 0 });
  } catch (err) {
    console.error("[consent/school]", err instanceof Error ? err.message : err);
    return said({ error: "not known" }, 503);
  }
}
