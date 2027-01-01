// /admin/workshops: the live workshops. The next one with a clock and who is coming, the Sundays after
// it, and the ones that are over with their recordings. Each row opens to be changed where it is.
import type { Metadata } from "next";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadWorkshops } from "@/lib/admin/portal/workshops";
import { heldBy } from "@/lib/tutor-pay/workshops";
import Workshops from "./Workshops";

export const metadata: Metadata = { title: "Workshops | Karman admin" };
export const dynamic = "force-dynamic";

export default async function WorkshopsPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string | string[] }>;
}) {
  await adminPage();
  const data = await loadWorkshops();
  if (!data) return <DidntLoad />;
  const held = await heldBy(data.past.flatMap((e) => e.id ?? []));
  const { open } = await searchParams;
  return (
    <Workshops {...data} held={[...held.keys()]} open={typeof open === "string" ? open : null} />
  );
}
