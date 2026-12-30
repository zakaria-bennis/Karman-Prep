// A line at the top of Today and School when the school's time is nearly over, or is: students drop to
// Free that day, and only Billing said so.
import { FREE_PLAN } from "@/lib/marketing/offer";
import type { SchoolContext } from "@/lib/school/access";
import { SOON_DAYS } from "@/lib/school/ending";
import { formatLongDate, freeYearLeft, renewalIsSet } from "@/lib/school/terms";
import { today } from "./dates";
import { Way } from "./Way";
import s from "./school.module.css";

export function SchoolTime({ ctx, now }: { ctx: SchoolContext; now: Date }) {
  if (renewalIsSet(ctx.school.billingStatus)) return null;
  const { days } = freeYearLeft(ctx.school.freeUntil, now);
  if (days > SOON_DAYS) return null;
  const day = formatLongDate(ctx.school.freeUntil);
  // the last day itself is still theirs
  const over = ctx.school.freeUntil.slice(0, 10) < today(now);
  return (
    <p className={s.time} role="status">
      {over ? `Your school's free year ended ${day}.` : `Your school's free year ends ${day}.`}{" "}
      {over
        ? "Students are on the Free plan now."
        : `After that, students start the Free plan, with ${FREE_PLAN.questionLimit} new questions.`}{" "}
      {ctx.role === "admin" ? (
        <Way href="/school/billing">See Billing</Way>
      ) : (
        "Your school's admin can help."
      )}
    </p>
  );
}
