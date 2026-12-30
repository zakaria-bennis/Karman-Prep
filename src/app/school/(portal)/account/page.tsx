/*
 * Account: the member's own name and sign-in, light or dark, support, deletion and sign out (portal-kit/You.tsx);
 * and, for a school admin, the school's name and who Karman writes to there. Opened from the picture in the menu.
 */
import type { Metadata } from "next";
import { requireSchoolContext } from "@/lib/school/access";
import { untypedAdmin } from "@/lib/school/db";
import { AccountPage } from "../../_portal/Account";
import { Head } from "../../_portal/bits";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "Account" };

export default async function SchoolAccountPage() {
  const ctx = await requireSchoolContext();
  let about = null;
  if (ctx.role === "admin") {
    const { data, error } = await untypedAdmin()
      .from("schools")
      .select("contact_name, contact_email")
      .eq("id", ctx.school.id)
      .maybeSingle();
    // shown empty after a failed read, a save would wipe what is kept: the error screen offers to try again
    if (error) throw new Error(`school contact: ${error.message}`);
    const row = data as { contact_name: string | null; contact_email: string | null } | null;
    about = {
      name: ctx.school.name,
      contactName: row?.contact_name ?? "",
      contactEmail: row?.contact_email ?? "",
    };
  }
  return (
    <div className={s.page}>
      <Head title="Account" />
      <AccountPage about={about} readOnly={ctx.readOnly} />
    </div>
  );
}
