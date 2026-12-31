/*
 * The page a student's invitation opens (founder, 2026-12-30): a parent bought them Private hours, which wait
 * here until they have an account, and until one who has an account already takes them. One button: make the account
 * (sign-up comes back here), then take the hours. When taking them ends their Pro plan, that is read first.
 */
import type { Metadata } from "next";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import { kit } from "@/components/portal-kit/kit";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { firstName, hoursWords, PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import { endsOnPaymentLine } from "@/lib/checkout/package-rules";
import { packOf, studentByLink, type Order } from "@/lib/private-orders/store";
import { reserveProfile } from "@/lib/reserve/buyer";
import { takeHours } from "./actions";

const W = PRIVATE_ORDER.join;
// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: "Your tutoring",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/** The Pro plan that ends when the signed-in student takes the hours, or null. */
async function endsHere(order: Order): Promise<string | null> {
  try {
    const me = await reserveProfile();
    if (!me || me.viewing || me.staff || me.who === "parent") return null;
    return await endsOnPaymentLine(me.clerkId, packOf(order), null, PRIVATE_ORDER.ends.joining);
  } catch (e) {
    // not said, so not told: takeHours then takes nothing and comes back here
    console.error("[private-orders] what the hours end could not be read", e);
    return null;
  }
}

export default async function JoinHoursPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ why?: string }>;
}) {
  const [{ token }, { why }] = await Promise.all([params, searchParams]);
  const found = await studentByLink(token);
  if (!found?.order.paid_checkout)
    return (
      <JoinFrame title={W.gone}>
        <p className={frame.meta}>{W.goneLine}</p>
      </JoinFrame>
    );
  const payer = firstName(found.order.payer_name);
  const ends = found.student.joined_at ? null : await endsHere(found.order);
  const bad = why && why in W.why ? W.why[why as keyof typeof W.why] : null;
  return (
    <JoinFrame title={payer ? W.title.replace("{payer}", payer) : W.titleAlone}>
      <p className={frame.meta}>{W.line.replace("{hours}", hoursWords(found.student.hours))}</p>
      {ends && <p className={frame.meta}>{ends}</p>}
      {bad && (
        <p className={frame.meta} role="alert">
          {bad}
        </p>
      )}
      <div className={frame.actions}>
        {why === "not-a-student" || why === "taken" ? (
          <SwitchAccount backTo={`/join/hours/${token}`} className={kit.go} />
        ) : (
          <form action={takeHours}>
            <input type="hidden" name="token" value={token} />
            {ends && <input type="hidden" name="told" value="1" />}
            <button type="submit" className={kit.go}>
              {W.go}
            </button>
          </form>
        )}
      </div>
    </JoinFrame>
  );
}
