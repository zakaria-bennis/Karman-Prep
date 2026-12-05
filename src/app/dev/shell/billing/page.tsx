// /dev/shell/billing: the three designs of Karman's own billing page (founder, 2026-12-05), inside
// the portal with a made-up Practice plan, opened on Settings, Plan and billing. Nothing here reaches
// Stripe or the database. Production builds return 404.
//   ?v=rows | pass | timeline       the design (rows by default)
//   ?step=page | ending | cancel | card   where it opens
//   ?night=0                        light mode
import { notFound, redirect } from "next/navigation";
import Portal from "@/app/dashboard/student/_portal/Shell";
import {
  BillingPreview,
  type Design,
  type Start,
} from "@/app/dashboard/student/_portal/billing/preview";

const DESIGNS: Design[] = ["rows", "pass", "timeline"];
const STARTS: Start[] = ["page", "ending", "cancel", "card"];

export default async function BillingDesignsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const one = (key: string) => (typeof q[key] === "string" ? q[key] : undefined);
  // the portal reads its own switches from the address: stand-ins, Practice, this folder
  if (one("folder") !== "plan" || one("real") !== "0") {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(q))
      if (typeof value === "string") next.set(key, value);
    next.set("real", "0");
    next.set("demo", "0");
    next.set("plan", "practice");
    next.set("page", "settings");
    next.set("folder", "plan");
    redirect(`/dev/shell/billing?${next}`);
  }
  const v = one("v") as Design | undefined;
  const step = one("step") as Start | undefined;
  return (
    <BillingPreview
      design={v && DESIGNS.includes(v) ? v : "rows"}
      start={step && STARTS.includes(step) ? step : "page"}
    >
      <Portal data={null} />
    </BillingPreview>
  );
}
