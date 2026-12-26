import Link from "next/link";
import { redirect } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { safeAuth } from "@/lib/auth/dev-auth";
import ReserveForm from "@/components/site/reserve/ReserveForm";
import { ROUTES } from "@/components/site/routes";
import { CONTACT, MARCH_PROGRAM as MP, formatPrice } from "@/lib/marketing/offer";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { reserveProfile } from "@/lib/reserve/buyer";
import { openPrograms } from "@/lib/reserve/programs";
import { openReservation } from "@/lib/reserve/service";

export const metadata = pageMeta(
  ROUTES.reserve,
  "Reserve a seat in a live SAT class | Karman Prep",
  `Reserve a seat in the ${MP.weeks}-week SAT cohort: ${formatPrice(MP.price)}, or a ${formatPrice(MP.depositAmount)} deposit and ${MP.installments.count} payments of ${formatPrice(MP.installments.amount)}.`
);

// the cohorts on offer depend on today's date, and the form on who is signed in
export const dynamic = "force-dynamic";

/** Reserve and pay for a cohort seat, in a few short steps (founder, 2026-11-13). The account comes
 *  first (founder, 2026-11-25: nobody pays before they have one): a visitor who is not signed in makes
 *  an account and comes straight back here. */
export default async function ReservePage() {
  const me = await reserveProfile();
  if (!me) {
    // No account: Get started, then back here.
    if (!(await safeAuth()).userId)
      redirect(`/auth/sign-up?redirect_url=${encodeURIComponent(ROUTES.reserve)}`);
    // Signed in, but the account has no email to send the receipt and the class link to. Get started
    // would see the session and send them straight back here, for ever.
    return <Notice {...RESERVE.noEmail} href={`mailto:${CONTACT.general}`} />;
  }
  // with no cohort open there is nothing to reserve (the server refuses too): no months, no "Not sure
  // yet", only the way to talk to Karman
  const programs = openPrograms(new Date());
  if (!programs.length) return <Notice {...RESERVE.closed} />;
  const seat = await openReservation(me.clerkId);
  return (
    <SitePage kind="lit" noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top" aria-label={RESERVE.title}>
        <div className="mist" aria-hidden="true" />
        <ReserveForm
          programs={programs}
          me={{
            who: me.who,
            firstName: me.firstName,
            fullName: me.fullName,
            satDate: me.satDate,
          }}
          open={
            seat
              ? {
                  id: seat.id,
                  who: seat.filled_by,
                  email: seat.parent_email,
                  name: seat.parent_name ?? "",
                  student: seat.student_first_name ?? "",
                  phone: seat.parent_phone ?? "",
                  program: seat.program_id ?? "",
                }
              : null
          }
        />
      </section>
    </SitePage>
  );
}

/** One card in place of the form: why there is nothing to reserve, and the way on. */
function Notice({
  headline,
  line,
  button,
  href,
}: {
  headline: string;
  line: string;
  button: string;
  href: string;
}) {
  return (
    <SitePage kind="lit" noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top" aria-label={RESERVE.title}>
        <div className="mist" aria-hidden="true" />
        <div className="rs gq-card">
          <div className="rs-step">
            <h1 tabIndex={-1}>{headline}</h1>
            <p className="rs-note">{line}</p>
            <div className="rs-nav">
              <span />
              <Link className="btn" href={href}>
                <span className="lb">{button}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SitePage>
  );
}
