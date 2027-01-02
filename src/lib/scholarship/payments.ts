// What a family paid for one cohort, as Stripe's payments: the whole price at once, or the deposit and the
// payments that followed it. Read from the purchase itself (plan_grants), so a seat reserved before the
// student had an account is found too.
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { createAdminClient } from "@/lib/supabase/server";
import type { CohortRecord } from "./queries";

const idOf = (x: string | { id: string } | null | undefined) =>
  typeof x === "string" ? x : (x?.id ?? null);

/** The checkouts that gave this student a Cohort, oldest first. Throws when they cannot be read. */
async function checkoutsOf(clerkId: string): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from("plan_grants")
    .select("source_ref")
    .eq("user_id", clerkId)
    .eq("source", "purchase")
    .eq("plan_id", MARCH_PROGRAM.planId)
    .order("starts_at");
  if (error) throw new Error(`the cohort purchase could not be read: ${error.message}`);
  return (data ?? []).flatMap((g) => (g.source_ref?.startsWith("cs_") ? [g.source_ref] : []));
}

/** Whether a checkout was for this class: it names it, or the SAT the class ends on. */
function isFor(session: Stripe.Checkout.Session, cohort: Pick<CohortRecord, "id" | "satDate">) {
  const { cohort_id: named, programId } = session.metadata ?? {};
  const sat = [MARCH_PROGRAM, ...NEXT_PROGRAMS].find((p) => p.id === programId)?.satDate;
  return named === cohort.id || (!!sat && sat === cohort.satDate?.slice(0, 10));
}

/** The payments taken after a deposit, oldest first. */
async function afterDeposit(customer: string | null, checkout: string): Promise<string[]> {
  if (!customer) return [];
  const { data: schedules } = await stripe.subscriptionSchedules.list({ customer, limit: 20 });
  const made = schedules.find((s) => s.metadata?.checkout_session === checkout);
  const subscription = idOf(made?.subscription) ?? idOf(made?.released_subscription);
  if (!subscription) return [];
  const { data: invoices } = await stripe.invoices.list({ subscription, limit: 20 });
  const ids: string[] = [];
  for (const i of invoices.filter((x) => x.status === "paid" && x.amount_paid > 0).reverse()) {
    const { data } = await stripe.invoicePayments.list({ invoice: i.id, status: "paid", limit: 1 });
    const id = idOf(data[0]?.payment.payment_intent);
    if (!id) throw new Error(`the payment of ${i.id} could not be read`);
    ids.push(id);
  }
  return ids;
}

/** Empty when it cannot be told which purchase was for this class: the admin then pastes the payment's id. */
export async function cohortPayments(
  clerkId: string,
  cohort: Pick<CohortRecord, "id" | "satDate">
): Promise<string[]> {
  const sessions: Stripe.Checkout.Session[] = [];
  for (const id of await checkoutsOf(clerkId))
    sessions.push(await stripe.checkout.sessions.retrieve(id));
  const own = sessions.filter((s) => isFor(s, cohort)).at(-1);
  const session = own ?? (sessions.length === 1 ? sessions[0] : null);
  const first = idOf(session?.payment_intent);
  if (!session || !first) return [];
  return session.metadata?.term === "installments"
    ? [first, ...(await afterDeposit(idOf(session.customer), session.id))]
    : [first];
}
