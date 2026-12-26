// The welcome email for a student whose Pro plan just started (welcomePlan in src/lib/mail/student.ts). Called by the
// Stripe webhook when the plan is live: paid, or in its free days. Once per plan, and never throws: an
// email that cannot be sent must not make Stripe repeat a payment that is already saved. Server only.
import { PRO_PLAN } from "@/lib/marketing/offer";
import { sendMail } from "@/lib/mail/send";
import { welcomePlan } from "@/lib/mail/student";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import { createAdminClient } from "@/lib/supabase/server";
import { claimOnce } from "./alerts";

export async function welcomeStudent(clerkId: string, subscriptionId: string): Promise<void> {
  try {
    const db = createAdminClient();
    const [{ data: user }, { data: run }] = await Promise.all([
      db.from("users").select("email, first_name").eq("clerk_id", clerkId).maybeSingle(),
      untypedAdmin()
        .from("quiz_runs")
        .select("id")
        .eq("student_id", clerkId)
        .eq("kind", "diagnostic")
        .not("completed_at", "is", null)
        .limit(1)
        .maybeSingle(),
    ]);
    if (!user?.email) return;
    if (!(await claimOnce(`welcome:${subscriptionId}`, "welcome", undefined, "welcome"))) return;
    await sendMail(
      user.email,
      welcomePlan({
        first: user.first_name,
        plan: PRO_PLAN.name,
        checked: !!run,
        url: `${appUrl()}${run ? "/dashboard/student" : "/learn/diagnostic"}`,
      })
    );
  } catch (e) {
    console.error("[billing] the welcome email was not sent", e);
  }
}
