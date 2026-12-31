// GET /family/<token>/start: the way on once a family's link is paid. The parent who paid signs in or makes their
// account, which then holds the order, and their portal opens. It is theirs only when the account has proved the
// email the link was made for: anybody else signed in is asked to sign in as the parent who paid, and nothing about
// their account changes. Whoever paid is not connected to a student by it: each student with an account is asked,
// and answers in their own Settings.
import { NextResponse, type NextRequest } from "next/server";
import { safeAuth } from "@/lib/auth/dev-auth";
import { provenEmails } from "@/lib/auth/proven-emails";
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
  const { userId: signedIn } = await safeAuth();
  if (!signedIn) return go(`/auth/sign-up?redirect_url=${encodeURIComponent(`${here}/start`)}`);
  const askThePayer = () => go(`${here}?who=payer`);
  const account = await reservingAccount();
  if (!account) return askThePayer();
  if (order.payer_id) {
    const me = sure(
      await orders().from("users").select("id").eq("clerk_id", account.clerkId).maybeSingle(),
      "the account"
    ) as { id: string } | null;
    return me?.id === order.payer_id ? go("/dashboard/parent") : askThePayer();
  }
  if (!(await provenEmails(account.clerkId)).includes(order.payer_email)) return askThePayer();
  const parent = await becomeParent(account.clerkId);
  // the payer's own address, but on a student account in use or a member of staff's: it opens its own portal
  if (!parent.ok) return go("/portal");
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
  return go("/dashboard/parent");
}
