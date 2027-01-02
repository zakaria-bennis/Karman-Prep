// The tutor portal (rebuilt from scratch, 2026-11-30): one page on the student portal's world, its
// pages chosen by the address (see ./_portal/Shell.tsx). Everything on the first screen is read
// here on the server; one student's or one class's page is read when it is opened.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeepZone } from "@/components/portal/useKeepZone";
import { tutorCaller } from "@/lib/tutor-portal/access";
import { portalData } from "@/lib/tutor-portal/portal-data";
import { firstHomework } from "./_portal/firstHomework";
import TutorPortal from "./_portal/Shell";

export const metadata: Metadata = { title: "Tutor portal" };
export const dynamic = "force-dynamic";

export default async function TutorPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const caller = await tutorCaller();
  if (!caller) redirect("/portal");
  const [{ page }, data] = await Promise.all([searchParams, portalData(caller)]);
  const homework = await firstHomework(
    caller,
    page,
    data.students.map((x) => x.clerkId)
  );
  return (
    <>
      <KeepZone who={caller.clerkId} kept={caller.zoneKept ?? null} />
      <TutorPortal data={data} viewer={caller.clerkId} zone={caller.zoneKept} homework={homework} />
    </>
  );
}
