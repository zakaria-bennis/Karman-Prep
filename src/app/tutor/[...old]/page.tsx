// The old tutor portal's addresses, kept working: emails, Stripe and Cal.com send people back to
// them. Each goes to its page in the rebuilt portal (/tutor, ./_portal/Shell.tsx). The rules are in
// src/lib/tutor-portal/old-links.ts.
import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { ownsBooking, tutorCaller } from "@/lib/tutor-portal/access";
import { oldLink } from "@/lib/tutor-portal/old-links";

export const dynamic = "force-dynamic";

export default async function OldTutorLink({ params }: { params: Promise<{ old: string[] }> }) {
  const { old } = await params;
  const to = oldLink(old);
  if (!to) notFound();
  if (to.kind === "url") redirect(to.url);
  // a session's note: only the session's own tutor (or an admin) is sent on to it; anyone else
  // lands on their own portal, learning nothing about whose session it was
  const caller = await tutorCaller();
  const mine = caller ? await ownsBooking(caller, to.bookingId) : null;
  if (!mine) redirect("/tutor");
  const { data } = await createAdminClient()
    .from("users")
    .select("clerk_id")
    .eq("id", mine.studentId)
    .maybeSingle();
  const student = (data as { clerk_id: string } | null)?.clerk_id;
  redirect(
    student
      ? `/tutor?student=${encodeURIComponent(student)}&session=${encodeURIComponent(to.bookingId)}&note=1`
      : "/tutor"
  );
}
