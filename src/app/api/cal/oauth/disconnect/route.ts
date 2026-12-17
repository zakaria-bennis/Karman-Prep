// ============================================================
// POST /api/cal/oauth/disconnect
//
// Wipe the tutor's Cal OAuth credentials + event-type binding.
// Students who were about to book with this tutor will start
// seeing the friendly "tutor finishing setup" banner again.
//
// Tutor (self) and admin can call this. Students get 403.
// ============================================================

import { NextResponse } from "next/server";
import { unlessAccountUnread } from "@/lib/auth/account-read-route";
import { auth } from "@clerk/nextjs/server";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";
import { clearCalConnection } from "@/lib/supabase/queries/cal-oauth";
import { VIEWING, viewingAs } from "@/lib/tutor-portal/viewing";

export const runtime = "nodejs";

async function handle() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // an admin only viewing as a tutor would disconnect their own Cal.com account: refused
  if (await viewingAs(userId)) return NextResponse.json({ error: VIEWING }, { status: 403 });
  const role = await fetchUserRole(userId);
  if (role !== "tutor" && role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const tutorUuid = await getUserUuidByClerkId(userId);
  if (!tutorUuid) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

  try {
    await clearCalConnection(tutorUuid);
  } catch (err) {
    console.error("[cal/oauth/disconnect] error:", err);
    return NextResponse.json({ error: "Failed to disconnect" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** An account that could not be read answers 503 with the words this screen already shows. */
export async function POST() {
  return unlessAccountUnread(() => handle(), { error: "Failed to disconnect" });
}
