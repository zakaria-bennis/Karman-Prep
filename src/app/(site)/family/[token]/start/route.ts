// GET /family/<token>/start: the way on once a family's link is paid. The parent signs in or makes their account,
// which then holds the order (one account's, whoever is first), and their portal opens. Whoever paid is not
// connected to a student by it: each student with an account is asked, and answers in their own Settings.
import { NextResponse, type NextRequest } from "next/server";
import { visitorOrigin } from "@/lib/checkout/origin";
import { keepPhone } from "@/lib/checkout/keep-phone";
import { becomeParent } from "@/lib/parent/account";
import { askToConnect } from "@/lib/parent/invites";
import { orderByLink, orders, sure } from "@/lib/private-orders/store";
import { reservingAccount } from "@/lib/reserve/buyer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origin = visitorOrigin(req);
  const go = (path: string) => NextResponse.redirect(new URL(path, origin), 303);
  const here = `/family/${encodeURIComponent(token)}`;
  const order = await orderByLink(token);
  if (!order?.paid_checkout) return go(here);
  const account = await reservingAccount();
  if (!account) return go(`/auth/sign-up?redirect_url=${encodeURIComponent(`${here}/start`)}`);
  const parent = await becomeParent(account.clerkId);
  // a student's or tutor's account opens its own portal and holds nothing of the payer's
  if (!parent.ok) return go("/portal");
  if (!order.payer_id) {
    const held = sure(
      await orders()
        .from("private_orders")
        .update({ payer_id: parent.userId })
        .eq("id", order.id)
        .is("payer_id", null)
        .select("id"),
      "the order"
    ) as unknown[];
    if (held.length) {
      await keepPhone(account.clerkId, order.payer_phone);
      for (const s of order.students)
        if (s.user_id) await askToConnect(s.user_id, parent.userId).catch(() => null);
    }
  }
  return go("/dashboard/parent");
}
