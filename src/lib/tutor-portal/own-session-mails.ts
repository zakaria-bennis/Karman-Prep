// Whether a family is emailed about what an outside tutor does to a session of their own (mail/runs/sessions.ts), so
// the page says who the tutor still has to tell. Server only; the caller has been checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EMAIL_ON } from "@/lib/integrations/resend/client";
import { mailsOn } from "@/lib/mail/post";
import { createAdminClient } from "@/lib/supabase/server";
import type { OwnMails } from "./own-session-words";

export async function ownMailsFor(studentUserId: string): Promise<OwnMails> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const [on, links, saved] = await Promise.all([
    mailsOn(),
    db
      .from("parent_student_links")
      .select("parent_user_id")
      .eq("student_user_id", studentUserId)
      .limit(1),
    db
      .from("tutor_affiliate_redemptions")
      .select("parent_email")
      .eq("student_user_id", studentUserId)
      .is("removed_at", null)
      .maybeSingle(),
  ]);
  if (links.error || saved.error) throw links.error ?? saved.error;
  const own = (saved.data as { parent_email: string | null } | null)?.parent_email;
  const known = links.data.length > 0 || !!own;
  const of = (what: string) => ({
    student: EMAIL_ON && on.has(`student/own-${what}` as Parameters<typeof on.has>[0]),
    parents: !(EMAIL_ON && on.has(`parent/own-${what}` as Parameters<typeof on.has>[0]))
      ? ("off" as const)
      : known
        ? ("sent" as const)
        : ("none" as const),
  });
  return { added: of("added"), canceled: of("canceled"), missed: of("missed") };
}
