// A line at the top of Today and School when the school's time is nearly over, or is: students drop to
// Free that day, and only Billing said so.
import { FREE_PLAN } from "@/lib/marketing/offer";
import type { SchoolContext } from "@/lib/school/access";
import { SOON_DAYS } from "@/lib/school/ending";
import { formatLongDate, timeLeft } from "@/lib/school/terms";
import { today } from "./dates";
import { Way } from "./Way";
import s from "./school.module.css";

export function SchoolTime({ ctx, now }: { ctx: SchoolContext; now: Date }) {
  const { days } = timeLeft(ctx.school.until, now);
  if (days > SOON_DAYS) return null;
  const day = formatLongDate(ctx.school.until);
  // the last day itself is still theirs
  const over = ctx.school.until.slice(0, 10) < today(now);
  return (
    <p className={s.time} role="status">
      {`Your school's time with Karman ${over ? "ended" : "ends"} ${day}.`}{" "}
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
