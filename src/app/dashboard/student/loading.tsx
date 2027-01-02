"use client";

// While the server reads the student's portal (page.tsx): the frame of the portal itself, its menu's
// glass and the first tab's panels in their places, never a blank screen (DESIGN.md 12). It wears the
// student's light or dark from the page's own `data-kp-mode`, set before the first paint (portal-mode.ts);
// no script of its own, which React would warn about when it draws this on the browser side.
import { usePathname, useSearchParams } from "next/navigation";
import { nameVars } from "@/components/portal-kit/LoadingWide";
import { shapeOf } from "@/components/portal-kit/loadingShapes";
import { portalFontVars } from "@/components/portal/fonts";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import lib from "./_portal/library.module.css";
import shell from "./_portal/shell.module.css";
import { TabSkeleton } from "./_portal/TabSkeleton";
import { PLACE_KEYS } from "./_portal/libraryPlaceKeys";
import l from "./loading.module.css";

export default function Loading() {
  // the tab the address names; a page of its own (the scholarship) is no tab
  const q = useSearchParams();
  const tab = q?.get("page") || "today";
  const hero = tab === "library" && !PLACE_KEYS.some((k) => q?.has(k));
  const at = usePathname() !== "/dashboard/student" ? "page" : hero ? "hero" : tab;
  const shape = shapeOf("student", at);
  return (
    <div className={`kp-shell ${portalFontVars} ${shell.shell}`} data-mode="auto">
      <div className={`${lib.glass} ${l.menu}`} aria-hidden="true" />
      <main className={shell.main}>
        <div className={shell.crumbs}>
          <span
            className={`${shell.title} ${l.title}`}
            style={nameVars(shape)}
            data-none={shape.name ? undefined : ""}
            aria-hidden="true"
            data-wait-fade
          />
        </div>
        <TabSkeleton tab={at} quiet />
      </main>
      <LoadingLogo />
    </div>
  );
}
