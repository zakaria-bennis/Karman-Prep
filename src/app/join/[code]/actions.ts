"use server";
// The student presses Join on a tutor's link (./page.tsx). It acts only for the signed-in account. When
// the code can no longer be used, Settings opens with it filled in, where the reason is shown.
import { redirect } from "next/navigation";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { settingsHref } from "@/lib/portal/settings-rules";
import { tryCode } from "@/lib/security/code-tries";
import { redeemCodeSchema } from "@/lib/tutor-affiliate/schemas";
import { affiliateDeps, requireClerkId } from "@/lib/tutor-affiliate/server";
import { redeemAffiliateCode } from "@/lib/tutor-affiliate/service";

export async function joinTutorAction(form: FormData): Promise<never> {
  const parsed = redeemCodeSchema.safeParse({ code: form.get("code") });
  if (!parsed.success) redirect(settingsHref("people", {}));
  const { code } = parsed.data;
  const clerkId = await requireClerkId();
  let joined = false;
  try {
    // a new account's record: pressing Join says it is a student's
    await ensureUserRow(clerkId);
    const result = await tryCode(clerkId, () =>
      redeemAffiliateCode(affiliateDeps, { studentClerkId: clerkId, rawCode: code })
    );
    joined = "ok" in result && result.ok;
  } catch (error) {
    console.error("[join] joining from a link failed:", error);
  }
  redirect(joined ? "/dashboard/student" : settingsHref("people", { code }));
}
