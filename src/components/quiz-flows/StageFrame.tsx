"use client";
// The frame for a screen around an activity that is not a question (founder, 2026-11-22: "the old
// look needs to just go"): the quiz's live landscape (QuizWorld), the one top bar at the top
// left (the way back and the screen's name, PageBar.tsx), and the content on frosted glass. It replaces the
// painted portal shell on every such screen; FlowFrame is this frame with the Library as the way
// back, and a server page can use it directly.
//
// Every child of a column is one piece of glass. A child that holds old portal Cards stays bare and
// each Card is a piece instead. The old parts (Card, Row, Cta, SectionHeader, Num,
// Ring) are restyled inside the frame by frame.module.css until they are rebuilt.
// Light or dark follows the saved choice, as the quiz does; Reduce motion holds it still.
import { useEffect, type ReactNode } from "react";
import { QuizWorld } from "@/components/learn/quiz-shell/QuizWorld";
import { usePinched } from "@/components/learn/quiz-shell/use-pinched";
import "@/components/learn/quiz-shell/pinched.css";
import { PageBar } from "@/components/portal-kit/PageBar";
import { portalFontVars } from "@/components/portal/fonts";
import { STILL_ATTR, stillChosen } from "@/lib/painting/motion";
import f from "./frame.module.css";

export function StageFrame({
  back,
  title,
  children,
  side,
  over,
}: {
  /** The way out, at the top left, named for where it goes ("Library"). */
  back: { href: string; label: string };
  /** The screen's name, in the bar beside the way back. */
  title?: string;
  children: ReactNode;
  /** A second column: beside the first on a wide screen, under it on a phone or a tablet. */
  side?: ReactNode;
  /** A question asked over the whole screen (LeaveDialog.tsx). */
  over?: ReactNode;
}) {
  // Settings, Reduce motion marks the root as the portal does, so the frame's own movement and
  // the old parts' count-ups hold still on a page opened straight from a link
  useEffect(() => {
    if (stillChosen()) document.documentElement.setAttribute(STILL_ATTR, "");
  }, []);
  const name = title?.trim();
  // pinched bigger: no landscape and no blur, so Safari's memory stays small (pinched.css)
  const pinched = usePinched();
  return (
    // data-flow-stage: what a stage's own rules are named through (quiz-shell.module.css, ending.module.css)
    <div
      className={`${portalFontVars} ${f.frame}`}
      data-flow-stage
      data-pinched={pinched || undefined}
    >
      <QuizWorld />
      <div className={f.top}>
        <PageBar from={back.label} href={back.href} name={name} />
      </div>
      <div className={f.body} data-side={side ? "" : undefined}>
        <div className={f.column}>{children}</div>
        {side && <div className={f.column}>{side}</div>}
      </div>
      {over}
    </div>
  );
}
