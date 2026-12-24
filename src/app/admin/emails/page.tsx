// /admin/emails: every email that waits for the founder's yes, by who gets it. Each has a switch, and opens to
// show it as the reader sees it.
import type { Metadata } from "next";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { loadEmails } from "@/lib/admin/portal/emails";
import { adminPage } from "@/lib/admin/portal/guard";
import Emails from "./Emails";

export const metadata: Metadata = { title: "Emails | Karman admin" };
export const dynamic = "force-dynamic";

export default async function EmailsPage({
  searchParams,
}: {
  searchParams: Promise<{ to?: string }>;
}) {
  await adminPage();
  const [{ to }, groups] = await Promise.all([searchParams, loadEmails()]);
  const reader = to === "parent" || to === "tutor" ? to : "student";
  return groups ? <Emails groups={groups} to={reader} /> : <DidntLoad />;
}
