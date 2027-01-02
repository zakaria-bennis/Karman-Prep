import "server-only";
/*
 * Two people buying Private hours for one student (founder, 2027-01-01). Each purchase is right by itself and both
 * sets of hours are added, so nothing is refused: the payment page says that hours were just added, a page opened
 * before that loads again when Pay is pressed, and when two different people still paid within a day, the founder is
 * told once to ask the family.
 */
import type Stripe from "stripe";
import { alertUntilSent, buyerOf } from "@/lib/billing/alerts";
import { about } from "@/lib/billing/alert-text";
import { stripe } from "@/lib/integrations/stripe/client";
import { untypedAdmin } from "@/lib/school/db";
import { hoursWords, packageHours, type HoursAdded } from "./package-words";

const DAY = 24 * 60 * 60 * 1000;
const PACKAGES = ["private-10", "private-20"];

/** The packages and extra hours paid for this student in the last day. Throws when it cannot be read. */
export async function hoursJustAdded(
  studentClerkId: string,
  now = Date.now()
): Promise<(HoursAdded & { checkout: string | null })[]> {
  const db = untypedAdmin();
  const since = new Date(now - DAY).toISOString();
  const [grants, extra] = await Promise.all([
    db
      .from("plan_grants")
      .select("plan_id, source_ref, created_at")
      .eq("user_id", studentClerkId)
      .eq("source", "purchase")
      .in("plan_id", PACKAGES)
      .is("revoked_at", null)
      .gt("created_at", since),
    db
      .from("private_hour_purchases")
      .select("hours, created_at, user:users!inner(clerk_id)")
      .eq("user.clerk_id", studentClerkId)
      .gt("created_at", since),
  ]);
  if (grants.error) throw grants.error;
  if (extra.error) throw extra.error;
  type Grant = { plan_id: string; source_ref: string | null; created_at: string };
  return [
    ...((grants.data ?? []) as Grant[]).map((g) => ({
      hours: packageHours(g.plan_id),
      at: Date.parse(g.created_at),
      checkout: g.source_ref,
    })),
    ...((extra.data ?? []) as { hours: number; created_at: string }[]).map((h) => ({
      hours: Number(h.hours),
      at: Date.parse(h.created_at),
      checkout: null,
    })),
  ];
}

const payerOf = (s: Stripe.Checkout.Session) => s.metadata?.buyerId ?? s.metadata?.userId ?? null;

/** After a package is paid: told once when someone else paid for one for the same student within the day. Never
 *  throws: the hours are in, and the payment page waits on this. */
export async function tellHoursTwice(session: Stripe.Checkout.Session): Promise<void> {
  const student = session.metadata?.userId;
  if (!student || !PACKAGES.includes(session.metadata?.planId ?? "")) return;
  try {
    const others = (await hoursJustAdded(student)).filter(
      (h) => h.checkout?.startsWith("cs_") && h.checkout !== session.id
    );
    for (const other of others) {
      // one payment Stripe cannot show never hides another
      const before = await stripe.checkout.sessions.retrieve(other.checkout!).catch((e) => {
        console.error(`[hours-twice] ${other.checkout} was not read`, e);
        return null;
      });
      if (!before) continue;
      // one payer in two open pages (2027-01-01): a page opened after the first payment said it was paid, and
      // paying then is meant
      const same = payerOf(before) === payerOf(session);
      if (same && session.created * 1000 > other.at) continue;
      const [who, first, second] = await Promise.all([
        buyerOf(student, null),
        buyerOf(payerOf(before) ?? student, null),
        buyerOf(payerOf(session) ?? student, null),
      ]);
      const name = who.name?.split(" ")[0] ?? "A student";
      const pair = [session.id, before.id].sort();
      // the same pair is told once, whichever payment is looked at first
      await alertUntilSent(`hours-twice:${pair.join(":")}`, "hours-twice", {
        subject: same
          ? `CHECK: Private hours bought twice for ${name}`
          : `CHECK: two people bought Private hours for ${name}`,
        lines: [
          same
            ? "One person paid on two pages that were open at the same time. All the hours were added."
            : "Two different people paid for hours for the same student within a day. All the hours were added.",
          "Ask the family if they meant both. If not, refund one in Stripe.",
          `${hoursWords(other.hours)}, paid by ${first.name ?? first.email ?? "someone"}: ${before.id}.`,
          `${hoursWords(packageHours(session.metadata!.planId!))}, paid by ${second.name ?? second.email ?? "someone"}: ${session.id}.`,
          "",
          ...about(who),
        ],
      });
    }
  } catch (e) {
    console.error("[hours-twice] two purchases for one student were not checked", e);
  }
}
