"use client";

// The frame of a page someone opens from an invite link (/join/parent, /join/student, /join/pay) before they are
// in a portal: the portals' own live landscape and frosted glass, one pane in the middle with the
// page's heading, and no menu (orchestrator for the founder, 2026-12-07: "plain frame, not the
// portal's account menu"). Light or dark is the one choice this browser keeps for every screen.
import "@/components/portal/portal.css";
import "@/components/portal/portal-lit.css";
import type { ReactNode } from "react";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import PortalPlace from "@/components/portal/PortalPlace";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { useKeptMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { KeptModeScript } from "./KeptModeScript";
import { glass, kitRoot } from "./kit";
import frame from "./joinFrame.module.css";

/** The landscape and the glass alone, for a page that lays out its own panes (/join/pay). */
export function LinkFrame({ children }: { children: ReactNode }) {
  const [dark] = useKeptMode();
  return (
    <div
      className={`kp-shell ${portalFontVars} ${shell.shell} ${kitRoot}`}
      data-mode={dark ? "dark" : "light"}
      suppressHydrationWarning
    >
      <KeptModeScript />
      <EarlyTaps />
      <PortalPlace />
      {children}
    </div>
  );
}

export function JoinFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <LinkFrame>
      <main className={frame.main}>
        <section className={`${glass} ${frame.pane}`} aria-labelledby="join-title">
          <h1 id="join-title">{title}</h1>
          {children}
        </section>
      </main>
    </LinkFrame>
  );
}
