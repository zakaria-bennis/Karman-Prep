import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import CallForm, { type CallMe } from "@/components/site/private/CallForm";
import CallAfterPay from "@/components/site/private/CallAfterPay";
import CallKept from "@/components/site/private/CallKept";
import { callWords } from "@/components/site/private/call-words";
import { safeAuth } from "@/lib/auth/dev-auth";
import { callerOf } from "@/lib/calls/caller";
import { callByKey, callOfUser, phoneOf } from "@/lib/calls/store";
import { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import { CALL_MINUTES, PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { section } from "@/lib/marketing/site-copy";
import { reserveProfile } from "@/lib/reserve/buyer";
import { centralDay } from "@/lib/dates/test-day";

export const metadata: Metadata = {
  ...pageMeta(
    ROUTES.call,
    `Book a free ${CALL_MINUTES}-minute SAT tutoring call | Karman Prep`,
    `Pick a time for a free ${CALL_MINUTES}-minute call about private SAT tutoring with Karman.`
  ),
  robots: { index: false },
};
// the date is read per request, so the calendar always starts from today
export const dynamic = "force-dynamic";

/** Booking a free call, by itself: where the plan-finder sends a student whose plan is private tutoring,
 *  and where the package picker (/private-tutoring/start) sends its quieter link with ?plan=private-20.
 *  With ?c=<secret> it is one booked call, to move or cancel (?c=mine: the signed-in account's own). With
 *  ?paid=<package>, right after paying, only the time is asked: who to call is known from the payment.
 *  The same form as the one that closes the Private tutoring page, with nothing else around it. */
export default async function CallPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; c?: string; paid?: string }>;
}) {
  const { plan, c, paid } = await searchParams;
  // the link in a family's own email, or under a call just booked: that call, to move or cancel
  /** Something could not be read: said as that, never as a call that is gone. */
  let trouble = false;
  const missed = (e: unknown) => {
    console.error("[calls] the call did not load", e);
    trouble = true;
    return null;
  };
  const given = c && c !== "mine" ? await callByKey(String(c)).catch(missed) : null;
  // "Move or cancel" from a portal's email, opened signed out: sign in, and back here
  if (c === "mine" && !(await safeAuth()).userId)
    redirect(`/auth/sign-in?redirect_url=${encodeURIComponent("/call?c=mine")}`);
  const chosen = PRIVATE_PACKAGES.find((p) => p.id === plan)?.name ?? "";
  // today in Central, the site's one clock (src/lib/dates/test-day.ts): the UTC day is already
  // tomorrow from 6 pm Central
  const today = centralDay();
  // a signed-in visitor (the plan-finder sends them here with an account) is not asked their name and
  // email again (founder, 2026-11-25); a visitor without an account gets the empty form
  const own = !!paid || c === "mine";
  const account = await reserveProfile().catch(own ? missed : () => null);
  // "Move or cancel" in a portal is the call of the account signed in; so is a call picked after paying
  const by =
    account && !account.viewing && own ? await callerOf(account.clerkId).catch(missed) : null;
  const mine = by ? await callOfUser(by).catch(missed) : null;
  const kept = given ?? mine;
  const phone = by && paid && !mine && !trouble ? await phoneOf(by.userId).catch(() => null) : null;
  const bought = PRIVATE_PACKAGES.find((p) => p.id === paid)?.name ?? "";
  const me: CallMe | null = account
    ? {
        first: account.firstName,
        last: account.fullName.slice(account.firstName.length).trim(),
        email: account.email,
      }
    : null;
  const paying = account && phone;
  return (
    <SitePage kind="lit" bare={!!paying} noTheme className={litFonts}>
      <section className="sect pg-sect pg-end pv-close pv-alone" id="top" aria-labelledby="call-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in">
          {paying ? (
            <CallAfterPay
              today={today}
              w={callWords()}
              say={PRIVATE_ORDER.call}
              badge={bought ? PRIVATE_ORDER.call.badge.replace("{plan}", bought) : null}
              who={{ name: account.fullName, email: account.email, phone }}
              plan={bought}
              next="/portal"
            />
          ) : c || mine || trouble ? (
            <CallKept
              today={today}
              w={callWords()}
              at={kept?.at ?? null}
              zone={kept?.zone}
              trouble={trouble && !kept}
              callKey={given ? String(c) : "mine"}
            />
          ) : (
            <>
              <h1 id="call-h">{section(36).headline}</h1>
              <CallForm today={today} w={callWords()} me={me} plan={chosen || bought} />
            </>
          )}
        </div>
      </section>
    </SitePage>
  );
}
