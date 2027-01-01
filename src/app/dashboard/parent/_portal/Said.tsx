"use client";

// Account: why checkout sent the parent back (?said=), first on the page.
import { useSearchParams } from "next/navigation";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { noticeOf } from "@/lib/checkout/notices";
import { PRO_PLAN } from "@/lib/marketing/offer";
import type { ChildView } from "@/lib/parent/view";
import { useParent } from "./context";

/** Whether Pro can be bought for the child shown; null when their plan is paused or could not be read. */
function proFor(child: ChildView, several: boolean): string | null {
  const other = several ? " For another student, press their name above." : "";
  if (child.pay)
    return `${PRO_PLAN.name} goes on each student's own account. Press "Get ${PRO_PLAN.name}" in Plan below to get it for ${child.firstName}.${other}`;
  if (child.paused || child.failed.includes("billing")) return null;
  return `${child.firstName} already has ${PRO_PLAN.name}, so there's nothing to buy.${other}`;
}

/** Why a purchase was refused, when checkout sent the parent back here (?said=). */
export function Said() {
  const { child, data } = useParent();
  const code = useSearchParams().get("said");
  // Pro, asked for by a parent of several: what it means for the child shown
  const pro = code === "pro-parent" && child && proFor(child, data.children.length > 1);
  if (pro) return <Say>{pro}</Say>;
  const said = noticeOf(code);
  return said ? <Say tone="problem">{said}</Say> : null;
}
