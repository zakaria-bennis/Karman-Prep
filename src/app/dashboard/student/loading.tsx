// While the server reads the student's portal (page.tsx): the frame of the portal itself, its menu's
// glass and the first tab's panels in their places, never a blank screen (DESIGN.md 12). It wears the
// student's light or dark from the page's own `data-kp-mode`, set before the first paint (portal-mode.ts);
// no script of its own, which React would warn about when it draws this on the browser side.
import { portalFontVars } from "@/components/portal/fonts";
import { EarlyFaces } from "@/components/shared/EarlyFaces";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import lib from "./_portal/library.module.css";
import shell from "./_portal/shell.module.css";
import { TabSkeleton } from "./_portal/TabSkeleton";
import l from "./loading.module.css";

export default function Loading() {
  return (
    <div className={`kp-shell ${portalFontVars} ${shell.shell}`} data-mode="auto">
      <EarlyFaces faces={["hanken", "heading"]} />
      <div className={`${lib.glass} ${l.menu}`} aria-hidden="true" />
      <main className={shell.main}>
        <div className={shell.crumbs}>
          <span className={`${shell.title} ${l.title}`} aria-hidden="true" data-wait-fade />
        </div>
        <TabSkeleton tab="page" quiet />
      </main>
      <LoadingLogo />
    </div>
  );
}
