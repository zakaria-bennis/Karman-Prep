// /admin/workshops: the live workshops. The next one with a clock and who is coming, the Sundays after
// it, and the ones that are over with their recordings. Each row opens to be changed where it is.
import type { Metadata } from "next";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { adminPage } from "@/lib/admin/portal/guard";
import { isToSet, loadWorkshops } from "@/lib/admin/portal/workshops";
import Workshops from "./Workshops";

export const metadata: Metadata = { title: "Workshops" };
export const dynamic = "force-dynamic";

export default async function WorkshopsPage() {
  await adminPage();
  const now = Date.now();
  const data = await loadWorkshops(now);
  if (!data) return <DidntLoad />;
  return <Workshops {...data} soon={data.ahead.filter((w) => isToSet(w, now)).length} />;
}
