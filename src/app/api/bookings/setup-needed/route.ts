// POST /api/bookings/setup-needed: the student's Schedule could not offer any times because their
// tutor has no booking calendar yet. The founder is told (src/lib/bookings/setup-alert.ts). Nothing
// is taken from the page: the student is the one signed in, and the tutor is read on the server. An
// admin viewing a student is signed in as themselves, with no tutor, so nothing is sent.
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { alertTutorSetup } from "@/lib/bookings/setup-alert";
import { isPack } from "@/lib/bookings/rules";
import { createAdminClient } from "@/lib/supabase/server";
import {
  canSelfBook,
  getActiveSubscription,
  getUserUuidByClerkId,
} from "@/lib/supabase/queries/bookings";
import { say, SAY } from "../replies";

export async function POST() {
  const { userId } = await auth();
  if (!userId) return say(401, SAY.signIn);
  try {
    const sub = await getActiveSubscription(userId);
    if (sub && canSelfBook(sub.tier) && isPack(sub.planId)) {
      const student = await getUserUuidByClerkId(userId);
      if (student) await alertTutorSetup(createAdminClient() as unknown as SupabaseClient, student);
    }
    // the same answer either way: the page has nothing to do with it
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[bookings] setup-needed failed", e);
    return say(500, SAY.broke);
  }
}
