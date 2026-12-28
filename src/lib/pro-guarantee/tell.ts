import "server-only";
/*
 * The email that answers a Pro guarantee claim, sent once the decision is saved: what an approved claim
 * brings, or the reason it was refused. Never throws: an email that cannot be sent never undoes a
 * decision, and the admin is told to write by hand.
 */
import { sendMail } from "@/lib/mail/send";
import { claimApproved, claimRefused } from "@/lib/mail/student";
import { settingsHref } from "@/lib/portal/settings-rules";
import { appUrl } from "@/lib/reserve/notify";
import { createAdminClient } from "@/lib/supabase/server";

export type ClaimAnswer = { gives: string } | { reason: string };

/** Whether the email went out. */
export async function tellClaimAnswer(
  claimId: string,
  clerkId: string,
  answer: ClaimAnswer
): Promise<boolean> {
  try {
    const { data: user } = await createAdminClient()
      .from("users")
      .select("email, first_name")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (!user?.email) return false;
    const to = { first: user.first_name, url: `${appUrl()}${settingsHref("guarantee")}` };
    return await sendMail(
      user.email,
      "gives" in answer ? claimApproved({ ...to, ...answer }) : claimRefused({ ...to, ...answer }),
      { once: `pro-claim:${claimId}` }
    );
  } catch (e) {
    console.error("[pro-guarantee] answer not emailed:", e instanceof Error ? e.message : e);
    return false;
  }
}
