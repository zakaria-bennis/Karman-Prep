"use server";

// Settings, Access code: the signed-in account types a code the founder gave out and gets its plan
// (src/lib/access-codes/redeem.ts). The account is always the signed-in one, never a submitted id.
import { revalidatePath } from "next/cache";
import { TOO_MANY_TRIES, withinLimit } from "@/lib/security/rate-limit";
import { requireClerkId } from "@/lib/tutor-affiliate/server";
import { redeemAccessCode, redeemAccessCodeSchema } from "@/lib/access-codes/redeem";
import { accessCodeDeps } from "@/lib/access-codes/server";

export type AccessCodeAnswer = { ok: true; text: string } | { ok: false; text: string };

const PLAN_NAME = { practice: "Practice", pro: "Pro" } as const;

export async function actionRedeemAccessCode(input: { code: string }): Promise<AccessCodeAnswer> {
  const parsed = redeemAccessCodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, text: "That code didn't work. Check it and try again." };
  try {
    const userId = await requireClerkId();
    if (!(await withinLimit("form", userId))) return { ok: false, text: TOO_MANY_TRIES };
    const r = await redeemAccessCode(accessCodeDeps(), { userId, code: parsed.data.code });
    if (!r.ok)
      return {
        ok: false,
        text:
          r.reason === "used-up"
            ? "This code has been used as many times as it can be."
            : "That code didn't work. Check it and try again.",
      };
    revalidatePath("/dashboard/student", "layout");
    const until = r.endsAt
      ? ` until ${new Date(r.endsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`
      : "";
    return { ok: true, text: `Your ${PLAN_NAME[r.planId]} plan is on${until}.` };
  } catch (error) {
    console.error("[access-code] redeem failed:", error);
    return { ok: false, text: "That didn't work. Try again." };
  }
}
