import "server-only";
/*
 * Receipts for Private packages, for the one who paid and nobody else (founder, 2026-11-30: payer
 * only). A package's record is its plan grant (plan_grants: the student, the plan, the checkout id);
 * the checkout says who paid (metadata.buyerId when a parent paid for the student, else the student)
 * and its charge holds Stripe's receipt. Read live from Stripe; nothing is stored here.
 */
import type Stripe from "stripe";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import type { UntypedAdmin } from "@/lib/school/db";

export interface PackageReceipt {
  id: string;
  at: string;
  cents: number;
  label: string;
  receiptUrl: string | null;
  refunded: boolean;
}

type Retrieve = (id: string) => Promise<Stripe.Checkout.Session>;

const NAME = new Map<string, string>(PRIVATE_PACKAGES.map((p) => [p.id, p.name]));

/** How long a checkout read from Stripe is kept: Settings and the parent's Account read every
 *  package's checkout on each load, and a paid checkout changes only when it is refunded. Only finished
 *  reads: a request on Cloudflare Workers must not await a read another one started. */
const KEEP_MS = 5 * 60_000;
const kept = new Map<string, { at: number; session: Stripe.Checkout.Session }>();

async function cachedRetrieve(id: string): Promise<Stripe.Checkout.Session> {
  const hit = kept.get(id);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.session;
  const { stripe } = await import("@/lib/integrations/stripe/client");
  const session = await stripe.checkout.sessions.retrieve(id, {
    expand: ["payment_intent.latest_charge"],
  });
  if (kept.size > 500) kept.clear();
  kept.set(id, { at: Date.now(), session });
  return session;
}

/** Who paid a Private order made before they had an account (src/lib/private-orders): its row knows, once
 *  they have one. */
async function payerOfOrder(db: UntypedAdmin, orderId: string | undefined) {
  if (!orderId) return null;
  const { data } = await db
    .from("private_orders")
    .select("payer:users!private_orders_payer_id_fkey (clerk_id)")
    .eq("id", orderId)
    .maybeSingle();
  const payer = (data as { payer: { clerk_id: string } | { clerk_id: string }[] | null } | null)
    ?.payer;
  return (Array.isArray(payer) ? payer[0] : payer)?.clerk_id ?? null;
}

/** The receipts for the student's packages that `payerClerkId` paid for, newest first. */
export async function packageReceipts(
  db: UntypedAdmin,
  studentClerkId: string,
  payerClerkId: string,
  retrieve?: Retrieve
): Promise<PackageReceipt[]> {
  const { data } = await db
    .from("plan_grants")
    .select("plan_id, source_ref")
    .eq("user_id", studentClerkId)
    .eq("source", "purchase")
    .in("plan_id", [...NAME.keys()])
    .order("created_at", { ascending: false })
    .limit(24);
  const refs = ((data ?? []) as { plan_id: string; source_ref: string | null }[]).filter((r) =>
    r.source_ref?.startsWith("cs_")
  );
  if (!refs.length) return [];
  const get: Retrieve = retrieve ?? cachedRetrieve;
  const found = await Promise.all(
    refs.map(async (r) => {
      const session = await get(r.source_ref!).catch(() => null);
      if (!session) return null;
      const payer =
        session.metadata?.buyerId ??
        session.metadata?.userId ??
        (await payerOfOrder(db, session.metadata?.orderId));
      if (payer !== payerClerkId) return null;
      const intent = session.payment_intent;
      const charge =
        intent && typeof intent !== "string" && intent.latest_charge
          ? typeof intent.latest_charge === "string"
            ? null
            : intent.latest_charge
          : null;
      if (!charge?.paid) return null;
      return {
        id: charge.id,
        at: new Date(charge.created * 1000).toISOString(),
        cents: charge.amount,
        label: NAME.get(r.plan_id) ?? "Private tutoring",
        receiptUrl: charge.receipt_url ?? null,
        refunded: charge.refunded,
      } satisfies PackageReceipt;
    })
  );
  return found.filter((x): x is PackageReceipt => x !== null);
}
