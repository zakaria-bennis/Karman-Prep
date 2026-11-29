// The tutor portal (rebuilt from scratch, 2026-11-30): one page on the student portal's world, its
// pages chosen by the address (see ./_portal/Shell.tsx). Everything on the first screen is read
// here on the server; one student's or one class's page is read when it is opened.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { tutorCaller } from "@/lib/tutor-portal/access";
import { loadTutorData } from "@/lib/tutor-portal/load";
import TutorPortal from "./_portal/Shell";

export const metadata: Metadata = { title: "Tutor portal" };
export const dynamic = "force-dynamic";

export default async function TutorPage() {
  const caller = await tutorCaller();
  if (!caller) redirect("/portal");
  return <TutorPortal data={await loadTutorData(caller)} />;
}
