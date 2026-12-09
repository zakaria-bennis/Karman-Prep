"use client";
// The classroom screen: the filmed valley and nothing else around the content, no menu, set large.
import Link from "next/link";
import type { ReactNode } from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import PortalFootage from "@/components/portal/PortalFootage";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { kitRoot } from "@/components/portal-kit/kit";
import { useKeptMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import s from "./school.module.css";
import b from "./boardPage.module.css";

export default function BoardFrame({ back, children }: { back: string; children: ReactNode }) {
  // the one light or dark every screen keeps, from the first frame (as the school portal itself)
  const [dark] = useKeptMode();
  return (
    <div
      className={`kp-shell ${portalFontVars} ${shell.shell} ${s.frame} ${b.frame}`}
      data-mode={dark ? "dark" : "light"}
      data-school-frame
      suppressHydrationWarning
    >
      <KeptModeScript />
      <PortalFootage />
      <main className={`${kitRoot} ${b.main}`}>
        <Link href={back} className={b.exit}>
          Done
        </Link>
        {children}
      </main>
    </div>
  );
}
