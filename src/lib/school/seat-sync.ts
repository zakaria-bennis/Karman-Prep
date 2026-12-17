import "server-only";
/*
 * "Billed once a year, for the seats you really use." A school's renewal is one yearly Stripe
 * subscription whose quantity is its seated students. The quantity follows the real count: when a
 * student joins or leaves (join-class.ts, the remove action) and again when Stripe announces the
 * coming renewal (the webhook's invoice.upcoming). Changes never prorate, so nothing is charged
 * between renewals: a student who joins mid-year is first billed at the next renewal. Test mode
 * tonight. A school with no renewal set up has nothing to sync.
 */
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { untypedAdmin } from "@/lib/school/db";
import { schoolStudentCount } from "./roster";

export type SeatSync =
  | { state: "none" }
  | { state: "synced"; quantity: number; changed: boolean; renewsAt: string | null };

/** The renewal's quantity for a seat count: at least one, as Stripe needs. */
export const billedSeats = (seated: number): number => Math.max(1, Math.floor(seated));

export async function syncSeatQuantity(schoolId: string): Promise<SeatSync> {
  const { data: school, error } = await untypedAdmin()
    .from("schools")
    .select("stripe_subscription_id")
    .eq("id", schoolId)
    .maybeSingle();
  if (error) throw error;
  const subId = (school?.stripe_subscription_id as string | null) ?? null;
  if (!subId) return { state: "none" };
  const sub = await stripe.subscriptions.retrieve(subId);
  if (sub.status === "canceled" || sub.status === "incomplete_expired") return { state: "none" };
  const item = sub.items.data[0];
  if (!item) return { state: "none" };
  const quantity = billedSeats(await schoolStudentCount(schoolId));
  const changed = item.quantity !== quantity;
  if (changed)
    await stripe.subscriptionItems.update(item.id, { quantity, proration_behavior: "none" });
  const end = (item as { current_period_end?: number }).current_period_end ?? sub.trial_end;
  return {
    state: "synced",
    quantity,
    changed,
    renewsAt: end ? new Date(end * 1000).toISOString() : null,
  };
}

/**
 * After a seat changes: sync, and log (never throw) when Stripe cannot be reached. Says what happened:
 * "synced", "none" (no renewal set up) or "failed". A failed sync bills nothing wrong: changes never
 * prorate, so the quantity only matters at renewal, and Stripe's invoice.upcoming notice syncs again
 * before then (the webhook answers 500 when that sync fails, so Stripe retries it).
 */
export async function syncSeatsQuietly(schoolId: string): Promise<"synced" | "none" | "failed"> {
  try {
    return (await syncSeatQuantity(schoolId)).state;
  } catch (e) {
    console.error("[school] seat count could not reach Stripe", { schoolId, error: e });
    return "failed";
  }
}

/** Stripe's notice that a renewal is coming: if it is a school's, bring its seats up to date. */
export async function syncSchoolForInvoice(invoice: Stripe.Invoice): Promise<boolean> {
  const raw = invoice as unknown as {
    subscription?: string | { id: string } | null;
    parent?: {
      subscription_details?: {
        subscription?: string | { id: string };
        metadata?: Record<string, string>;
      };
    } | null;
  };
  const details = raw.parent?.subscription_details;
  const schoolId = details?.metadata?.school_id;
  if (!schoolId) return false;
  await syncSeatQuantity(schoolId);
  return true;
}
