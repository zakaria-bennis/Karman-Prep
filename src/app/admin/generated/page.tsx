// The old Generated questions page moved (2026-11-30): the review queue is in Questions and the hide
// switch is in Settings. This address still works.
import { redirect } from "next/navigation";
import { adminPage } from "@/lib/admin/portal/guard";

export default async function Moved() {
  await adminPage();
  redirect("/admin/bank/review");
}
