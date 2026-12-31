// The welcome email for a student whose Pro plan just started (welcomePlan in src/lib/mail/student.ts). Called by the
// Stripe webhook when the plan is live: paid, or in its free days. Once per plan, and never throws: an
// email that cannot be sent must not make Stripe repeat a payment that is already saved. Server only.
import { PRO_PLAN } from "@/lib/marketing/offer";
import { sendMail } from "@/lib/mail/send";
import { welcomePlan } from "@/lib/mail/student";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import { createAdminClient } from "@/lib/supabase/server";
import { claimOnce, releaseClaim } from "./alerts";
import { tellPayerStarted } from "./pro-payer";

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
    // a parent who pays gets their own word of it
    await tellPayerStarted(clerkId, subscriptionId);
    if (!user?.email) return;
    const key = `welcome:${subscriptionId}`;
    if (!(await claimOnce(key, "welcome", undefined, "welcome"))) return;
    const ok = await sendMail(
      user.email,
      welcomePlan({
        first: user.first_name,
        plan: PRO_PLAN.name,
        checked: !!run,
        url: `${appUrl()}${run ? "/dashboard/student" : "/learn/diagnostic"}`,
      }),
      { once: key }
    ).catch((e) => {
      console.error("[billing] the welcome email was refused", e);
      return false;
    });
    // not sent: the claim goes back, so it can go when the free days turn into the paid plan
    if (!ok) await releaseClaim(key, "welcome");
  } catch (e) {
    console.error("[billing] the welcome email was not sent", e);
  }
}
