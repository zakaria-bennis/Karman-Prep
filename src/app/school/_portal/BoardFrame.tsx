"use client";
// The class board's frame: the live landscape and nothing else around the content, no menu, set large.
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { kitRoot } from "@/components/portal-kit/kit";
import { useKeptMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { KeptModeScript } from "@/components/portal-kit/KeptModeScript";
import { QUIET } from "./btn";
import { useFocusOnArrival } from "./useKeepFocus";
import s from "./school.module.css";
import b from "./boardPage.module.css";

export default function BoardFrame({
  back,
  bare,
  children,
}: {
  /** Where Close goes; without one there is no Close. */
  back?: string;
  /** What is in it fills the screen and has its own way out (the quiz's screen). */
  bare?: boolean;
  children: ReactNode;
}) {
  // the one light or dark every screen keeps, from the first frame (as the school portal itself)
  const [dark] = useKeptMode();
  const box = useRef<HTMLDivElement>(null);
  useFocusOnArrival(box);
  return (
    <div
      ref={box}
      // the quiz's screen keeps its own buttons: the shell's and the kit's rules stay off it
      className={`kp-shell ${portalFontVars} ${bare ? "" : `${shell.shell} ${s.frame} ${b.frame}`}`}
      data-mode={dark ? "dark" : "light"}
      data-school-frame
      suppressHydrationWarning
    >
      <KeptModeScript />
      <EarlyTaps />
      <PortalPlace />
      {bare ? (
        children
      ) : (
        <main className={`${kitRoot} ${b.main}`}>
          {back && (
            <Link href={back} className={`${QUIET} ${b.exit}`}>
              Close
            </Link>
          )}
          {children}
        </main>
      )}
    </div>
  );
}
