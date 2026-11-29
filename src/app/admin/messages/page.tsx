// The old Messages page moved into the rebuilt admin portal (2026-11-30); this address still works.
import { redirect } from "next/navigation";

export default function Moved() {
  redirect("/admin/leads?tab=messages");
}
