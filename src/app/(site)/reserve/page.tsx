import { redirect } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { safeAuth } from "@/lib/auth/dev-auth";
import Notice from "@/components/site/reserve/Notice";
import ReserveForm from "@/components/site/reserve/ReserveForm";
import { ROUTES } from "@/components/site/routes";
import { CONTACT, MARCH_PROGRAM as MP, formatPrice } from "@/lib/marketing/offer";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { reserveProfile } from "@/lib/reserve/buyer";
import { ownHoursFirst, seatHoursFirst } from "@/lib/reserve/hours-first";
import { UNDECIDED, openPrograms } from "@/lib/reserve/programs";
import { parentPaying, seatAlready } from "@/lib/reserve/already";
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
export default async function ReservePage({
  searchParams,
}: {
  searchParams: Promise<{ sat?: string }>;
}) {
  // the SAT picked on the Pricing card, or in the form itself ("not sure yet" too)
  const { sat } = await searchParams;
  // with no cohort open there is nothing to reserve (the server refuses too): no months, no "Not sure
  // yet", only the way to talk to Karman. Said before anyone is asked to make an account for it
  const programs = openPrograms(new Date());
  if (!programs.length) return <Notice {...RESERVE.closed} />;
  const me = await reserveProfile();
  if (!me) {
    // No account: Get started, then back here.
    if (!(await safeAuth()).userId)
      redirect(
        `/auth/sign-up?redirect_url=${encodeURIComponent(
          sat ? `${ROUTES.reserve}?sat=${encodeURIComponent(sat)}` : ROUTES.reserve
        )}`
      );
    // Signed in, but the account has no email to send the receipt and the class link to. Get started
    // would see the session and send them straight back here, for ever.
    return <Notice {...RESERVE.noEmail} href={`mailto:${CONTACT.general}`} />;
  }
  if (me.staff) return <Notice {...RESERVE.staff} />;
  // a student with Private hours to use sees that in place of the form (package-rules.ts). When the hours
  // cannot be read the form opens, and its payment does not until they can
  const unread = (e: unknown) => {
    console.error("[reserve] what the family has already could not be read", e);
    return null;
  };
  const first = me.who === "parent" ? null : await ownHoursFirst(me.clerkId).catch(unread);
  if (first) return <Notice {...first} />;
  const already = me.who === "parent" ? null : await seatAlready(me.clerkId).catch(unread);
  if (already) return <Notice {...already} />;
  const seat = await openReservation(me.clerkId);
  const paying = me.who === "parent" && !seat ? await parentPaying(me.clerkId).catch(unread) : null;
  // a parent coming back to a seat for a student with hours to use hears it before the way to pay
  const wait = seat?.student_first_name ? await seatHoursFirst(seat).catch(unread) : null;
  return (
    <SitePage kind="lit" noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top" aria-label={RESERVE.title}>
        <div className="mist" aria-hidden="true" />
        <ReserveForm
          programs={programs}
          picked={sat === UNDECIDED || programs.some((p) => p.id === sat) ? sat : undefined}
          note={paying}
          me={{
            who: me.who,
            firstName: me.firstName,
            fullName: me.fullName,
            satDate: me.satDate,
            account: me.clerkId,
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
                  wait: wait?.line ?? null,
                }
              : null
          }
        />
      </section>
    </SitePage>
  );
}
