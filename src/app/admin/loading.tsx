"use client";

// While an admin page is read: under the admin's own title and Find (AdminPortal.tsx, which stays on
// screen), the portals' loading panel (PageLoading), so the page area is never blank or left
// showing the page before (launch checklist, "Skeleton loaders on every loading state", 2026-12-10).
// A rebuilt page gets one tall panel of glass where its first panel stands; a workshop page, already in
// a pane of glass, gets the rows alone.
import { usePathname } from "next/navigation";
import { PageLoading } from "@/components/portal-kit/PortalLoading";
import { isWorkshop } from "./_portal/nav";

export default function Loading() {
  const pathname = usePathname() ?? "/admin";
  return <PageLoading kind={isWorkshop(pathname) ? "sheet" : "page"} />;
}
