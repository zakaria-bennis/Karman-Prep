// POST /api/bookings/setup-needed: the student's Schedule could not offer any times because their
// tutor has no booking calendar yet. The founder is told (src/lib/bookings/setup-alert.ts). The student
// is the one signed in, or a student connected to the parent signed in, and the tutor is read on the
// server. An admin viewing a student is signed in as themselves, with no tutor, so nothing is sent.
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { bookingFor } from "@/lib/bookings/family";
import { alertTutorSetup } from "@/lib/bookings/setup-alert";
import { isPack } from "@/lib/bookings/rules";
import { createAdminClient } from "@/lib/supabase/server";
import { canSelfBook, getActiveSubscription } from "@/lib/supabase/queries/bookings";
import { say, SAY } from "../replies";
import { setupNeededBodySchema } from "../schemas";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return say(401, SAY.signIn);
  const parsed = setupNeededBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return say(400, SAY.body, { issues: parsed.error.issues });
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    const who = await bookingFor(db, userId, parsed.data.studentId);
    const sub = who && (await getActiveSubscription(who.clerkId));
    if (who && sub && canSelfBook(sub.tier) && isPack(sub.planId))
      await alertTutorSetup(db, who.studentUuid);
    // the same answer either way: the page has nothing to do with it
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[bookings] setup-needed failed", e);
    return say(500, SAY.broke);
  }
}
