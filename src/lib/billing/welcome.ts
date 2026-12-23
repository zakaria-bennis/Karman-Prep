// The welcome email for a student whose Pro plan just started (src/emails/Welcome.tsx). Called by the
// Stripe webhook when the plan is live: paid, or in its free days. Once per plan, and never throws: an
// email that cannot be sent must not make Stripe repeat a payment that is already saved. Server only.
import { PRO_PLAN } from "@/lib/marketing/offer";
import { appUrl, captured } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import { createAdminClient } from "@/lib/supabase/server";
import {
  WELCOME_FOOT,
  welcomeButton,
  welcomeLines,
  welcomeSubject,
  type WelcomeProps,
} from "@/emails/Welcome";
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
    const props: WelcomeProps = {
      firstName: user.first_name,
      plan: PRO_PLAN.name,
      checked: !!run,
      url: `${appUrl()}${run ? "/dashboard/student" : "/learn/diagnostic"}`,
    };
    const lines = [...welcomeLines(props), `${welcomeButton(props)}: ${props.url}`, WELCOME_FOOT];
    if (await captured(welcomeSubject(props), lines, user.email).catch(() => false)) return;
    if (!process.env.RESEND_API_KEY) return;
    const { sendWelcomeEmail } = await import("@/lib/integrations/resend/welcome-email");
    await sendWelcomeEmail(user.email, props);
  } catch (e) {
    console.error("[billing] the welcome email was not sent", e);
  }
}
