/*
 * Billing, in one module: the free year as the kit's ring (it empties as the year runs out) beside
 * the yearly bill for the seats really used, and the one button. How it works is folded underneath.
 * Before each renewal the seat count is brought up to date in Stripe (src/lib/school/seat-sync.ts),
 * so the bill follows the students the school has. Admins only. Stripe is in test mode tonight.
 */
import type { Metadata } from "next";
import { count } from "@/components/portal-kit/format";
import { Panel, Ring } from "@/components/portal-kit/kit";
import { requireSchoolAdmin } from "@/lib/school/access";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { schoolStudentCount } from "@/lib/school/roster";
import { billedSeats, syncSeatQuantity, type SeatSync } from "@/lib/school/seat-sync";
import { formatLongDate, freeYearLeft, yearlyCost } from "@/lib/school/terms";
import { confirmRenewal } from "../../admin-actions";
import { BillingButton } from "../../_portal/BillingButtons";
import { Head } from "../../_portal/bits";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ renewal?: string }>;
}) {
  let ctx = await requireSchoolAdmin();
  const { renewal } = await searchParams;
  let justSet = false;
  if (renewal && ctx.school.billingStatus === "free_year") {
    justSet = await confirmRenewal(renewal).catch((e: unknown) => {
      console.error("[school] renewal confirm failed", e);
      return false;
    });
    if (justSet) ctx = await requireSchoolAdmin();
  }
  const seats = await schoolStudentCount(ctx.school.id);
  let sync: SeatSync | { state: "error" } = { state: "none" };
  if (ctx.school.stripeSubscriptionId) {
    sync = await syncSeatQuantity(ctx.school.id).catch((e: unknown) => {
      console.error("[school] seat sync failed", e);
      return { state: "error" as const };
    });
  }
  const freeUntil = formatLongDate(ctx.school.freeUntil);
  const { days, share } = freeYearLeft(ctx.school.freeUntil);
  const set = ctx.school.billingStatus !== "free_year";
  const price = SCHOOL_PLAN.pricePerStudentPerYear;
  const billed = billedSeats(seats);
  const renewsOn =
    sync.state === "synced" && sync.renewsAt ? formatLongDate(sync.renewsAt) : freeUntil;

  return (
    <div className={s.page}>
      <Head title="Billing" back={{ href: "/school/overview", label: "School" }} />
      {justSet && (
        <p className={s.note} role="status">
          Renewal is set. Nothing is charged before {freeUntil}.
        </p>
      )}
      <Panel title="Free year">
        <div className={s.beside}>
          <Ring
            value={share}
            label={days ? `${count(days)} days of the free year left` : "The free year has ended"}
          >
            <b>{count(days)}</b>
            {days === 1 ? "day left" : "days left"}
          </Ring>
          <div className={s.stack}>
            <ul className={s.rows}>
              <li className={`${s.row} ${s.plain}`}>
                <span className={s.rowText}>
                  <b>Students with a seat</b>
                  <small>Counted across every class, each student once</small>
                </span>
                <span className={s.rowEnd}>{count(seats)}</span>
              </li>
              <li className={`${s.row} ${s.plain}`}>
                <span className={s.rowText}>
                  <b>Price</b>
                  <small>Per student, per year</small>
                </span>
                <span className={s.rowEnd}>${price}</span>
              </li>
              <li className={`${s.row} ${s.plain}`}>
                <span className={s.rowText}>
                  <b>At today&apos;s size</b>
                  <small>
                    {set ? `Charged on ${renewsOn}` : `Nothing is charged before ${freeUntil}`}
                  </small>
                </span>
                <span className={s.rowEnd}>${count(yearlyCost(seats))} a year</span>
              </li>
            </ul>
            <div>
              <BillingButton set={set} />
            </div>
          </div>
        </div>
        <details className={s.fold}>
          <summary>How it works</summary>
          <div className={s.stack}>
            <p className={s.note}>
              {days ? `Free until ${freeUntil}` : "The free year has ended"}. Then ${price} per
              student a year, billed once a year. Every student has a Practice plan of their own.
            </p>
            <p className={s.note}>
              Before each renewal we count your seats again, so you pay for the students you really
              have.
            </p>
            <p className={s.note}>
              A student who joins during the year is billed from the next renewal. A student you
              remove stops counting.
            </p>
            {set && (
              <p className={s.note} role="status">
                {sync.state === "synced"
                  ? `Stripe has ${sync.quantity} ${sync.quantity === 1 ? "seat" : "seats"} for the next renewal.`
                  : sync.state === "error"
                    ? "We couldn't reach Stripe just now. Your seat count is checked again before renewal."
                    : `Stripe will bill ${billed} ${billed === 1 ? "seat" : "seats"} at renewal.`}
              </p>
            )}
          </div>
        </details>
      </Panel>
    </div>
  );
}
