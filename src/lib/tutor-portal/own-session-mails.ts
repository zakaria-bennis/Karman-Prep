// Whether a family is emailed about what an outside tutor does to a session of their own (mail/runs/sessions.ts), so
// the page says who the tutor still has to tell. Server only; the caller has been checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EMAIL_ON } from "@/lib/integrations/resend/client";
import { mailsOn } from "@/lib/mail/post";
import { createAdminClient } from "@/lib/supabase/server";
import { MOST_A_DAY, type OwnMails } from "./own-session-words";

const STAMP = { added: "created_at", canceled: "canceled_at", missed: "no_show_at" } as const;
type What = keyof typeof STAMP;

export async function ownMailsFor(studentUserId: string): Promise<OwnMails> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  /** Whether the family had as many emails of this kind today as we send: one for each press. */
  const full = async (what: What) => {
    const { data, error } = await db
      .from("tutor_own_sessions")
      .select(`tutor_user_id, at:${STAMP[what]}`)
      .eq("student_user_id", studentUserId)
      .gte(STAMP[what], dayAgo)
      .limit(1000);
    if (error) throw error;
    const presses = new Set(data.map((r) => JSON.stringify(r)));
    return presses.size >= MOST_A_DAY;
  };
  const [on, links, saved, added, canceled, missed] = await Promise.all([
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
    full("added"),
    full("canceled"),
    full("missed"),
  ]);
  const over = { added, canceled, missed };
  if (links.error || saved.error) throw links.error ?? saved.error;
  const own = (saved.data as { parent_email: string | null } | null)?.parent_email;
  const known = links.data.length > 0 || !!own;
  const of = (what: What) => {
    const goes = (to: "student" | "parent") =>
      EMAIL_ON && !over[what] && on.has(`${to}/own-${what}`);
    const parents = !goes("parent") ? "off" : known ? "sent" : "none";
    return { student: goes("student"), parents } as const;
  };
  return { added: of("added"), canceled: of("canceled"), missed: of("missed") };
}
