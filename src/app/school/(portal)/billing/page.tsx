/*
 * Billing: what will this cost, and when. The free year as the kit's ring (it empties as the year runs
 * out) beside the yearly bill for the seats really used, and the one button. Before each renewal the
 * seat count is brought up to date in Stripe (src/lib/school/seat-sync.ts), so the bill follows the
 * students the school has. Admins only.
 */
import type { Metadata } from "next";
import { count } from "@/components/portal-kit/format";
import { Panel, Ring } from "@/components/portal-kit/kit";
import { requireSchoolAdmin } from "@/lib/school/access";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { schoolStudentCount } from "@/lib/school/roster";
import { syncSeatQuantity, type SeatSync } from "@/lib/school/seat-sync";
import { formatLongDate, freeYearLeft, renewalIsSet, yearlyBill } from "@/lib/school/terms";
import { confirmRenewal } from "../../admin-actions";
import { BillingButton } from "../../_portal/BillingButtons";
import { Head } from "../../_portal/bits";
import s from "../../_portal/school.module.css";
import v from "../../_portal/overview.module.css";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ renewal?: string }>;
}) {
  let ctx = await requireSchoolAdmin();
  const { renewal } = await searchParams;
  let justSet = false;
  if (renewal && !renewalIsSet(ctx.school.billingStatus)) {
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
  const set = renewalIsSet(ctx.school.billingStatus);
  // the price is agreed with each school: nothing is quoted, or asked for, before its first renewal
  const agreed = ctx.school.billingStatus !== "free_year";
  const price = SCHOOL_PLAN.pricePerStudentPerYear;
  const bill = yearlyBill(seats);
  const renewsOn =
    sync.state === "synced" && sync.renewsAt ? formatLongDate(sync.renewsAt) : freeUntil;

  return (
    <div className={s.page}>
      <Head title="Billing" back={{ href: "/school/overview", label: "School" }} />
      <Panel label="Billing" className={v.bill}>
        <Ring
          value={share}
          label={days ? `${count(days)} days of the free year left` : "The free year has ended"}
        >
          <b>{count(days)}</b>
          free {days === 1 ? "day" : "days"} left
        </Ring>
        <div className={v.sum}>
          {agreed ? (
            <p className={v.total}>
              ${count(bill.dollars)}
              <small> {bill.per}</small>
            </p>
          ) : (
            <p className={v.total}>
              {count(seats)}
              <small> {seats === 1 ? "student" : "students"}</small>
            </p>
          )}
          <p className={s.says}>
            {agreed && seats > 0 && (
              <>
                {count(seats)} {seats === 1 ? "student" : "students"} at ${price} each.{" "}
              </>
            )}
            {set
              ? `Next charge ${renewsOn}.`
              : days
                ? `Nothing to pay before ${freeUntil}. We'll agree on the price with your school before then.`
                : `The free year ended ${freeUntil}.${agreed ? "" : " Write to us and we'll agree on what comes next."}`}
          </p>
          {justSet && (
            <p className={s.says} role="status">
              Renewal is set.
            </p>
          )}
          {renewal && !set && (
            <p className={s.problem} role="alert">
              Stripe hasn&apos;t confirmed the renewal yet. Reload this page in a minute.
            </p>
          )}
          {sync.state === "error" && (
            <p className={s.problem} role="alert">
              We couldn&apos;t reach Stripe just now. Your seats are counted again before renewal.
            </p>
          )}
          {agreed && <BillingButton set={set} />}
        </div>
        {agreed && (
          <ul className={v.how}>
            <li>You pay for the students in your classes, counted again before each renewal.</li>
            <li>Add a student during the year and they are free until the renewal.</li>
            <li>Remove a student and the next bill leaves them out.</li>
          </ul>
        )}
      </Panel>
    </div>
  );
}
