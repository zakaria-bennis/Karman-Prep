"use server";

// Settings, Access code: the signed-in account types a code the founder gave out and gets its plan
// (src/lib/access-codes/redeem.ts). The account is always the signed-in one, never a submitted id.
import { revalidatePath } from "next/cache";
import { tryCode } from "@/lib/security/code-tries";
import { requireClerkId } from "@/lib/tutor-affiliate/server";
import { redeemAccessCode, redeemAccessCodeSchema } from "@/lib/access-codes/redeem";
import { accessCodeDeps } from "@/lib/access-codes/server";
import { getPlan } from "@/lib/plans";
import { GIVEN_PRO, PRO_PLAN } from "@/lib/marketing/offer";

export type AccessCodeAnswer = { ok: true; text: string } | { ok: false; text: string };

const PLAN_NAME = { practice: "Pro", pro: "Pro" } as const;

export async function actionRedeemAccessCode(input: { code: string }): Promise<AccessCodeAnswer> {
  const parsed = redeemAccessCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, text: "That code didn't work. Check it and try again." };
  try {
    const userId = await requireClerkId();
    const r = await tryCode(userId, () =>
      redeemAccessCode(accessCodeDeps(), { userId, code: parsed.data.code })
    );
    if ("refused" in r) return { ok: false, text: r.refused };
    if (!r.ok)
      return {
        ok: false,
        text:
          r.reason === "used-up"
            ? "This code has been used as many times as it can be."
            : "That code didn't work. Check it and try again.",
      };
    revalidatePath("/dashboard/student", "layout");
    // a Cohort seat or hours stay the plan they see, so the answer says what the code left as it was
    const larger = await getPlan(userId).then(
      (p) => !["free", GIVEN_PRO.id, PRO_PLAN.id].includes(p.planId),
      () => false
    );
    const until = r.endsAt
      ? ` until ${new Date(r.endsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`
      : "";
    if (larger)
      return {
        ok: true,
        text: `The code worked: Pro is added${until}. Your own plan already has all of Pro and stays as it is.`,
      };
    return { ok: true, text: `Your ${PLAN_NAME[r.planId]} plan is on${until}.` };
  } catch (error) {
    console.error("[access-code] redeem failed:", error);
    return { ok: false, text: "That didn't work. Try again." };
  }
}
