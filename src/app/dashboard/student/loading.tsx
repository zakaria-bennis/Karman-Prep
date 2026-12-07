// While the server reads the student's portal (page.tsx): the frame of the portal itself, its menu's
// glass and the first tab's panels in their places, never a blank screen (DESIGN.md 12). It wears the
// student's light or dark before it paints, as the portal does (portal-mode.ts).
import { portalFontVars } from "@/components/portal/fonts";
import { shellModeScript } from "@/lib/themes/portal-mode";
import lib from "./_portal/library.module.css";
import shell from "./_portal/shell.module.css";
import { TabSkeleton } from "./_portal/TabSkeleton";
import l from "./loading.module.css";

export default function Loading() {
  return (
    <div
      className={`kp-shell ${portalFontVars} ${shell.shell}`}
      data-mode="dark"
      suppressHydrationWarning
    >
      <script dangerouslySetInnerHTML={{ __html: shellModeScript() }} />
      <div className={`${lib.glass} ${l.menu}`} aria-hidden="true" />
      <main className={shell.main}>
        <div className={shell.crumbs}>
          <span className={`${shell.title} ${l.title}`} aria-hidden="true" />
        </div>
        <TabSkeleton tab="page" />
      </main>
    </div>
  );
}
