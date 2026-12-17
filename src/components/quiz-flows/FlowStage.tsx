"use client";
// Where an activity begins and ends (founder, 2026-11-18): the portal's live landscape with one
// piece of frosted glass on it, the same world the questions sit on. It replaces the old painted
// portal shell (FlowFrame) one activity at a time; the skill set is the first.
import Link from "next/link";
import type { ReactNode } from "react";
import { portalFontVars } from "@/components/portal/fonts";
import { QuizWorld } from "@/components/learn/quiz-shell/QuizWorld";
import { usePinched } from "@/components/learn/quiz-shell/use-pinched";
import "@/components/learn/quiz-shell/pinched.css";
import kit from "@/components/portal-kit/kit.module.css";
import s from "./stage.module.css";

export function FlowStage({
  back,
  children,
}: {
  /** The way out, at the top left. */
  back: { href: string; label: string };
  children: ReactNode;
}) {
  // pinched bigger: no landscape and no blur, so Safari's memory stays small (pinched.css)
  const pinched = usePinched();
  return (
    <div
      className={`${portalFontVars} ${s.stage}`}
      data-flow-stage
      data-pinched={pinched || undefined}
    >
      <QuizWorld />
      <Link className={s.back} href={back.href}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M14.500 6.500L9 12l5.500 5.500" />
        </svg>
        {back.label}
      </Link>
      <main className={s.main}>{children}</main>
    </div>
  );
}

/** The one button to press: the portal's normal main button (kit.go). While `busy` a small ring
 *  turns in place of its words and it cannot be pressed. */
export function Go({
  children,
  href,
  onClick,
  busy = false,
  hint,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  busy?: boolean;
  /** The key that presses it, shown at its right where there is a keyboard ("Enter"). */
  hint?: string;
}) {
  const inside = (
    <>
      <span>{children}</span>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M5 12h13M12.500 6.500L18 12l-5.500 5.500" />
      </svg>
      {hint && <kbd aria-hidden="true">{hint}</kbd>}
    </>
  );
  const className = `${kit.go} ${s.go}`;
  return href ? (
    <Link
      className={className}
      href={href}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : undefined}
      data-rise
    >
      {inside}
    </Link>
  ) : (
    <button
      type="button"
      className={className}
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
      data-rise
    >
      {inside}
    </button>
  );
}
