"use client";

// While an admin page is read: under the admin's own title and Find (AdminPortal.tsx, which stays on
// screen), the student portal's loading panels (TabSkeleton), so the page area is never blank or left
// showing the page before (launch checklist, "Skeleton loaders on every loading state", 2026-12-10).
// A rebuilt page gets one tall panel of glass where its first panel stands; a workshop page, already in
// a pane of glass, gets the rows alone.
import { usePathname } from "next/navigation";
import { TabSkeleton } from "@/app/dashboard/student/_portal/TabSkeleton";
import { isWorkshop } from "./_portal/nav";

export default function Loading() {
  const pathname = usePathname() ?? "/admin";
  return <TabSkeleton tab={isWorkshop(pathname) ? "sheet" : "page"} />;
}
