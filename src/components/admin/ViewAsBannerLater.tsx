"use client";

// The admin's "view as" notice on the pages the server draws the same for every visitor (the public
// site above all, so those pages can be built once): asked for in the browser, only once someone is
// signed in, and never in the portals, where the server draws it itself (lib/admin/view-as-areas.ts).
// GET /api/view-as answers only a real admin's own cookies.
import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { ViewAs } from "@/lib/admin/view-as";
import { serverDrawsViewAs } from "@/lib/admin/view-as-areas";
import ImpersonationBanner from "./ImpersonationBanner";

export default function ViewAsBannerLater() {
  const { isSignedIn } = useAuth();
  const pathname = usePathname() ?? "/";
  const here = !serverDrawsViewAs(pathname);
  const [viewAs, setViewAs] = useState<ViewAs | null>(null);

  useEffect(() => {
    if (!isSignedIn || !here) return;
    let live = true;
    fetch("/api/view-as", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { viewAs?: ViewAs | null } | null) => {
        if (live) setViewAs(body?.viewAs ?? null);
      })
      .catch(() => {
        // no notice: the portals still draw theirs
      });
    return () => {
      live = false;
    };
  }, [isSignedIn, here, pathname]);

  if (!isSignedIn || !here || !viewAs) return null;
  return <ImpersonationBanner role={viewAs.role} userName={viewAs.userName} />;
}
