import { redirect } from "next/navigation";
import OrderPay from "@/components/site/private/OrderPay";
import { ROUTES } from "@/components/site/routes";
import { orderPayment } from "@/lib/private-orders/pay";
import { orderById, sitePayPath } from "@/lib/private-orders/store";
import { reserveProfile } from "@/lib/reserve/buyer";
import { userIdOf } from "@/lib/tutor-portal/access";

export const metadata = {
  title: { absolute: "Karman Prep: Payment" },
  robots: { index: false },
};
export const dynamic = "force-dynamic";

/** Paying for a private package for a student who may have no account yet (founder, 2026-12-30): their name and
 *  email are typed between the contact information and the payment method. /checkout/start makes the order. */
export default async function PrivatePayPage({
  searchParams,
}: {
  searchParams: Promise<{ o?: string }>;
}) {
  const { o: id = "" } = await searchParams;
  const me = await reserveProfile();
  if (!me)
    redirect(`/auth/sign-in?redirect_url=${encodeURIComponent(`/checkout/private?o=${id}`)}`);
  const [order, userId] = await Promise.all([orderById(id), userIdOf(me.clerkId)]);
  if (!order || !userId || order.payer_id !== userId) redirect(ROUTES.privateStart);
  // an admin viewing the site as somebody pays for nothing in their name
  if (me.viewing) redirect(ROUTES.privateStart);
  const pay = await orderPayment(order);
  // refunded, or from before a price changed: the package is picked again, at today's price
  if (pay.state === "over") redirect(`${ROUTES.privateStart}?plan=${order.pack}`);
  return (
    <OrderPay
      order={order}
      pay={pay}
      at={{ order: order.id }}
      here={sitePayPath(order)}
      next={`/call?paid=${order.pack}`}
      back={`${ROUTES.privateStart}?plan=${order.pack}`}
      whose={me.who !== "parent"}
    />
  );
}
