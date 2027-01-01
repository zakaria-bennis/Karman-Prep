/*
 * Billing: until when, and how to renew. The school's time as the kit's ring (it empties as the days run
 * out) beside its students. A school pays by an invoice Karman sends, and the founder marks it paid with a
 * new last day (admin/schools): nothing is paid here, so there is no price and one way to reach us.
 * Admins only.
 */
import type { Metadata } from "next";
import { count } from "@/components/portal-kit/format";
import { Panel, Ring } from "@/components/portal-kit/kit";
import { CONTACT } from "@/lib/marketing/offer";
import { requireSchoolAdmin } from "@/lib/school/access";
import { schoolStudentCount } from "@/lib/school/roster";
import { formatLongDate, timeLeft } from "@/lib/school/terms";
import { Head } from "../../_portal/bits";
import { GO, QUIET } from "../../_portal/btn";
import { today } from "../../_portal/dates";
import s from "../../_portal/school.module.css";
import v from "../../_portal/overview.module.css";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage() {
  const { school } = await requireSchoolAdmin();
  const now = new Date();
  const seats = await schoolStudentCount(school.id);
  const { days, share } = timeLeft(school.until, today(now));
  const over = school.until.slice(0, 10) < today(now);
  const left = `${school.paid || over ? "" : "free "}${days === 1 ? "day" : "days"} left`;

  return (
    <div className={s.page}>
      <Head title="Billing" back={{ href: "/school/overview", label: "School" }} />
      <Panel label="Billing" className={v.bill}>
        <Ring value={share} label={`${count(days)} ${left}`}>
          <b>{count(days)}</b>
          {left}
        </Ring>
        <div className={v.sum}>
          <p className={v.total}>
            <small>{over ? "License ended" : school.paid ? "Paid until" : "Free until"}</small>{" "}
            {formatLongDate(school.until)}
          </p>
          <p className={s.says}>
            {count(seats)} student {seats === 1 ? "account is" : "accounts are"} in your classes.{" "}
            {over
              ? "To renew the license, contact Karman billing. We will send an invoice."
              : school.paid
                ? "We will send the next invoice before that day."
                : "No payment is due before that day. We will agree on a price with your school for the time after it, then send an invoice."}
          </p>
          <a
            className={over ? GO : QUIET}
            href={`mailto:${CONTACT.billing}?subject=${encodeURIComponent(school.name)}`}
          >
            Email billing
          </a>
          {/* the button opens an email app, and a school's computer may have none */}
          <p className={s.says}>{CONTACT.billing}</p>
        </div>
      </Panel>
    </div>
  );
}
