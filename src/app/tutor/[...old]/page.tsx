// The old tutor portal's addresses, kept working: emails, Stripe and Cal.com send people back to
// them. Each goes to its page in the rebuilt portal (/tutor, ./_portal/Shell.tsx). The rules are in
// src/lib/tutor-portal/old-links.ts.
import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { oldLink } from "@/lib/tutor-portal/old-links";

export const dynamic = "force-dynamic";

export default async function OldTutorLink({ params }: { params: Promise<{ old: string[] }> }) {
  const { old } = await params;
  const to = oldLink(old);
  if (!to) notFound();
  if (to.kind === "url") redirect(to.url);
  // a session's note: find whose session it is, then open its note
  const { data } = await createAdminClient()
    .from("bookings")
    .select("student:users!bookings_student_id_fkey(clerk_id)")
    .eq("id", to.bookingId)
    .maybeSingle();
  const student = (data as { student: { clerk_id: string } | null } | null)?.student?.clerk_id;
  redirect(
    student
      ? `/tutor?student=${encodeURIComponent(student)}&session=${encodeURIComponent(to.bookingId)}&note=1`
      : "/tutor"
  );
}
