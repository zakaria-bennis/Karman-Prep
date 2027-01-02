"use server";
/*
 * Plans the signed-in parent pays for whose student is not connected to them (src/lib/parent/still-paying.ts):
 * the list for Account, and Stripe's page for the card, the invoices and canceling. The payer is checked again
 * with Stripe before it opens.
 */
import { z } from "zod";
import { customerPortalUrl, isPayer } from "@/lib/billing-portal/stripe";
import { requireParentContext } from "@/lib/parent/server";
import { stillPaying, type StillPaying } from "@/lib/parent/still-paying";
import { VIEWING_AS } from "@/lib/parent/view";
import { untypedAdmin } from "@/lib/school/db";

const shownSchema = z.array(z.string().max(60)).max(50);

/** Null when it could not be read. `shown`: the students on the page that asks. One who connected since is not there
 *  yet, and neither was their plan (2027-01-02). */
export async function stillPayingAction(shown: string[]): Promise<StillPaying[] | null> {
  const seen = shownSchema.safeParse(shown);
  if (!seen.success) return null;
  const ctx = await requireParentContext();
  if (ctx.isAdmin) return [];
  return stillPaying(
    ctx.viewer,
    ctx.children.filter((c) => seen.data.includes(c.id)).map((c) => c.clerkId)
  ).catch((error) => {
    console.error("[parent] plans still paid for could not be read", error);
    return null;
  });
}

const idSchema = z.string().uuid();
const REFUSED = "Billing opens only for the person who paid.";

export async function openPaidPlanAction(
  id: string
): Promise<{ ok: true; url: string } | { ok: false; text: string }> {
  const ctx = await requireParentContext();
  if (ctx.viewingAs) return { ok: false, text: VIEWING_AS };
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, text: REFUSED };
  try {
    const { data, error } = await untypedAdmin()
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("id", parsed.data)
      .maybeSingle();
    if (error) throw error;
    const customer = data?.stripe_customer_id as string | null | undefined;
    if (!customer || !(await isPayer(customer, ctx.viewer))) return { ok: false, text: REFUSED };
    const url = await customerPortalUrl(customer, "/dashboard/parent?page=account", {
      cancel: true,
    });
    return { ok: true, url };
  } catch (error) {
    console.error("[parent] billing for a plan still paid for failed", error);
    return { ok: false, text: "Stripe couldn't open billing. Try again in a minute." };
  }
}
