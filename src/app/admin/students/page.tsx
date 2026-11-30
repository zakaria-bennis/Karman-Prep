// The old Students page moved into the rebuilt admin portal (2026-11-30); this address still works.
import { redirect } from "next/navigation";
import { adminPage } from "@/lib/admin/portal/guard";

export default async function Moved() {
  await adminPage();
  redirect("/admin/people?role=student");
}
