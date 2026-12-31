import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AskPayer from "@/components/site/private/AskPayer";
import OrderPay from "@/components/site/private/OrderPay";
import { orderPayment } from "@/lib/private-orders/pay";
import { orderByLink, linkPath } from "@/lib/private-orders/store";

// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: { absolute: "Karman Prep: Payment" },
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/** The page the founder's link opens after a call (founder, 2026-12-30): a family's own hours, price and first
 *  session, paid here with no account needed first. It stops after a week, or when he turns it off. */
export default async function FamilyPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ who?: string }>;
}) {
  const [{ token }, { who }] = await Promise.all([params, searchParams]);
  const order = await orderByLink(token);
  if (!order) notFound();
  // sent back by /start: signed in, but not as the parent who paid
  if (who === "payer" && order.paid_checkout)
    return <AskPayer email={order.payer_email} backTo={`${linkPath(order)}/start`} />;
  return (
    <OrderPay
      order={order}
      pay={await orderPayment(order)}
      at={{ link: token }}
      here={linkPath(order)}
      next={`${linkPath(order)}/start`}
      back=""
      whose={false}
    />
  );
}
