import "server-only";
/*
 * A parent who pays for a student's Pro gets their own copy of what the student is told: it started, it ended, a
 * guarantee claim was answered (the last two are sent from mail/billing.ts and pro-guarantee/tell.ts). None throws.
 */
import { parentPayer } from "@/lib/checkout/parent-pay";
import { sendOnce } from "@/lib/mail/again";
import { claimAnswered, proStarted } from "@/lib/mail/family-news";
import type { Mail } from "@/lib/mail/mail";
import { name, one, userBy } from "@/lib/mail/money-kit";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";

type Student = NonNullable<Awaited<ReturnType<typeof userBy>>>;

/** The parent who pays for this subscription, and whose it is. Null when the student pays for it. */
export async function payerOf(clerkId: string, subscriptionId: string) {
  const [who, sub] = await Promise.all([
    userBy(clerkId),
    one<{ stripe_customer_id: string | null }>(
      untypedAdmin()
        .from("subscriptions")
        .select("stripe_customer_id")
        .eq("stripe_subscription_id", subscriptionId)
        .maybeSingle()
    ),
  ]);
  const payer =
    who &&
    (await parentPayer(
      { id: who.id, clerkId, email: who.email },
      { customerId: sub?.stripe_customer_id ?? null, subscriptionId },
      appUrl()
    ));
  return who && payer ? { who, payer } : null;
}

async function tellPayer(
  clerkId: string,
  subscriptionId: string,
  id: string,
  about: string,
  mail: (who: Student, url: string) => Mail
): Promise<void> {
  try {
    const got = await payerOf(clerkId, subscriptionId);
    if (!got) return;
    await sendOnce({
      id,
      key: `${id}:${about}`,
      userId: null,
      to: got.payer.email,
      mail: mail(got.who, got.payer.manageUrl),
    });
  } catch (e) {
    console.error(`[billing] the payer was not told (${id})`, e);
  }
}

export const tellPayerStarted = (clerkId: string, subscriptionId: string) =>
  tellPayer(clerkId, subscriptionId, "pro-started", subscriptionId, (who, url) =>
    proStarted({ student: name(who.first_name), plan: PRO_PLAN.name, url })
  );

/** The claim is about the plan they paid for last. */
export async function tellPayerClaim(
  clerkId: string,
  claimId: string,
  answer: Parameters<typeof claimAnswered>[0]["answer"]
): Promise<void> {
  try {
    const sub = await one<{ stripe_subscription_id: string | null }>(
      untypedAdmin()
        .from("subscriptions")
        .select("stripe_subscription_id")
        .eq("user_id", clerkId)
        .eq("plan_id", PRO_PLAN.id)
        .not("stripe_subscription_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
    );
    if (sub?.stripe_subscription_id)
      await tellPayer(clerkId, sub.stripe_subscription_id, "claim-answered", claimId, (who, url) =>
        claimAnswered({ student: name(who.first_name), answer, url })
      );
  } catch (e) {
    console.error("[pro-guarantee] the payer was not told of the answer", e);
  }
}
