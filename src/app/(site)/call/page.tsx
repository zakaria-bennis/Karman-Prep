import type { Metadata } from "next";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import CallForm, { type CallMe } from "@/components/site/private/CallForm";
import { callWords } from "@/components/site/private/call-words";
import { CALL_MINUTES, PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { section } from "@/lib/marketing/site-copy";
import { reserveProfile } from "@/lib/reserve/buyer";
import { centralDay } from "@/lib/dates/test-day";
import "../styles/more-wide.css";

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
 *  The same form as the one that closes the Private tutoring page, with nothing else around it. */
export default async function CallPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const { plan } = await searchParams;
  const chosen = PRIVATE_PACKAGES.find((p) => p.id === plan)?.name ?? "";
  // today in Central, the site's one clock (src/lib/dates/test-day.ts): the UTC day is already
  // tomorrow from 6 pm Central
  const today = centralDay();
  // a signed-in visitor (the plan-finder sends them here with an account) is not asked their name and
  // email again (founder, 2026-11-25); a visitor without an account gets the empty form
  const account = await reserveProfile({ record: false }).catch(() => null);
  const me: CallMe | null = account
    ? {
        first: account.firstName,
        last: account.fullName.slice(account.firstName.length).trim(),
        email: account.email,
      }
    : null;
  return (
    <SitePage kind="lit" noTheme className={`${litFonts} tight`}>
      <section className="sect pg-sect pg-end pv-close pv-alone" id="top" aria-labelledby="call-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in">
          <h1 id="call-h">{section(36).headline}</h1>
          <CallForm today={today} w={callWords()} me={me} plan={chosen} />
        </div>
      </section>
    </SitePage>
  );
}
