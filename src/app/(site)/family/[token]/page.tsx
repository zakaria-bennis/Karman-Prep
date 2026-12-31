import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
export default async function FamilyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await orderByLink(token);
  if (!order) notFound();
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
