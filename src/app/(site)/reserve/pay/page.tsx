import { redirect } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { planBullets } from "@/components/site/deal/pricing-data";
import Notice from "@/components/site/reserve/Notice";
import Paid from "@/components/site/reserve/Paid";
import PayStage from "@/components/site/reserve/PayStage";
import SendToParent from "@/components/site/reserve/SendToParent";
import PayTrouble from "@/components/site/reserve/PayTrouble";
import { ROUTES } from "@/components/site/routes";
import { installmentDates } from "@/lib/admin/money/ledger";
import { MARCH_PROGRAM as MP, formatPrice } from "@/lib/marketing/offer";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { safeAuth } from "@/lib/auth/dev-auth";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { allPrograms } from "@/lib/reserve/programs";
import { seatEndsLine } from "@/lib/reserve/ends-line";
import { isSeatParent, seatPayPath } from "@/lib/reserve/pay-path";
import { buyerOf, paymentFor, referenceOf } from "@/lib/reserve/service";
import { SITE } from "@/lib/marketing/site-copy";
import { seatPaid, seatStillOpen } from "../actions";

export const metadata = {
  title: { absolute: "Karman Prep: Payment" },
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const W = RESERVE.payPage;

/** "on March 1, March 15 and March 29"; "every two weeks" when the class has no days yet. */
const daysWords = (days: number[]) =>
  days.length
    ? `on ${new Intl.ListFormat("en-US").format(
        days.map((d) =>
          new Date(d).toLocaleDateString("en-US", {
            ...{ month: "long", day: "numeric", timeZone: "America/Chicago" },
          })
        )
      )}`
    : "every two weeks";

/** The account looking at the page (for an admin viewing as a family, the family's), or null when
 *  nobody is signed in. Throws when it cannot be read. */
async function visitor(): Promise<string | null> {
  const { userId } = await safeAuth();
  return userId ? (await resolveEffectiveClerkId(userId)).clerkId : null;
}

/** Our own payment page for a reserved seat (founder, 2026-11-14): Stripe's fields inside our page, with
 *  the one-tap ways to pay first. Reached from the last step of Reserve a seat. Once the seat is paid
 *  the same address shows "paid" and the way on (founder, 2026-11-25); a way of paying that leaves the
 *  site comes back here with ?s=, the checkout Stripe says was finished. */
export default async function ReservePayPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; s?: string; p?: string }>;
}) {
  const { id = "", s = "", p = "" } = await searchParams;
  const pay = await paymentFor(id, s, p);
  if (!pay) redirect(ROUTES.reserve);
  // The page shows the family's email and phone, the open payment, and once paid the seat's own link.
  // The address alone is not the key to those: only the account that made the reservation sees them
  // (found 2026-12-27), and the parent whose email brought them here by the seat's own parent link. A
  // reservation from before accounts came first has no such account, and opens as it did.
  const buyer = buyerOf(pay.seat);
  const here = seatPayPath(id, { parentToken: p, session: s });
  if (buyer && !isSeatParent(pay.seat, p)) {
    // "not signed in" is only ever Clerk's own answer: an account that could not be read, or has no
    // email yet, sent to sign in would come straight back here, round and round
    const me = await visitor().catch(() => "unread" as const);
    if (me === "unread") return <PayTrouble again={here} />;
    if (!me) redirect(`/auth/sign-in?redirect_url=${encodeURIComponent(here)}`);
    if (me !== buyer) redirect(ROUTES.reserve);
  }
  if (pay.state === "trouble") return <PayTrouble again={here} />;
  if (pay.state === "hours") return <Notice {...pay.first} />;
  const { seat } = pay;
  // a Pro plan this seat ends, said before paying (founder, 2026-12-17)
  const ends = pay.state === "open" ? await seatEndsLine(seat) : null;
  const deposit = seat.payment_option === "installments";
  const sat = allPrograms().find((p) => p.id === seat.program_id)?.sat;
  const what = sat ? W.what.replace("{sat}", sat) : W.whatOpen;
  const amount = formatPrice(deposit ? MP.depositAmount : MP.price);
  // the days Stripe takes the three payments on (installment-schedule.ts), counted from the day of the deposit
  const days = deposit
    ? installmentDates(seat.paid_at ? Date.parse(seat.paid_at) : Date.now(), seat.program_id)
    : [];
  const later = deposit
    ? {
        label: W.later
          .replace("{count}", String(MP.installments.count))
          .replace("{days}", daysWords(days)),
        each: W.each.replace("{each}", formatPrice(MP.installments.amount)),
      }
    : null;
  const paid = {
    name: seat.student_first_name ?? "",
    what,
    amount,
    price: formatPrice(MP.price),
    later,
    reference: referenceOf(seat.id),
    email: seat.parent_email,
    next: `/reserve/welcome?r=${seat.claim_token}`,
  };
  return (
    <SitePage kind="lit" bare noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top">
        <div className="mist" aria-hidden="true" />
        {pay.state === "open" ? (
          <PayStage
            flow="reserve"
            settle={seatPaid.bind(null, seat.id)}
            payable={seatStillOpen.bind(null, { reservationId: seat.id, parentToken: p })}
            clientSecret={pay.clientSecret}
            tapSecret={pay.tapSecret}
            publishableKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""}
            back={`${ROUTES.reserve}?back=${seat.id}`}
            title={W.title.replace("{name}", seat.student_first_name ?? "")}
            what={what}
            amount={amount}
            price={formatPrice(MP.price)}
            later={later}
            includes={planBullets("cohort")}
            promise={RESERVE.pay.promise}
            email={seat.parent_email}
            phone={seat.parent_phone ?? ""}
            promo={!deposit}
            legal={{
              terms: { href: ROUTES.terms, label: SITE["terms link"] },
              privacy: { href: ROUTES.privacy, label: SITE["privacy link"] },
            }}
            notice={pay.retried ? RESERVE.payPage.bankFailed : undefined}
            info={ends}
            paid={paid}
            // the student's own page, never the parent's, who came by the seat's own link; gone once paid
            below={
              seat.filled_by === "student" && buyer && !isSeatParent(seat, p) ? (
                <SendToParent seat={seat.id} email={seat.parent_email} />
              ) : null
            }
          />
        ) : (
          <Paid {...paid} state={pay.state} />
        )}
      </section>
    </SitePage>
  );
}
