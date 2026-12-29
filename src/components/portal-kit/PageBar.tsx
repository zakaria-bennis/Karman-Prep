// The one top bar of every page inside another, in every portal and on every activity's start and end screen:
// one short line of glass that says where you are, "Library / Math" (founder, 2026-12-27: he chose it of three;
// the bar before it stood too tall). The arrow and the page above it are the way back; this page's own name
// follows. A page with nothing above it has its name alone, and no bar.
//
// `name` left out: the screen says its own name further down, so the bar names only where it leads.
// It works on the server and in the browser; the colors are those of the place it stands in.
import Link from "next/link";
import type { ComponentType, ReactNode, Ref } from "react";
import s from "./pageBar.module.css";

type To = { href: string; className?: string; label?: string; children: ReactNode };

export type PageBarProps = {
  /** The page the way back leads to. Left out where it is simply the page before. */
  from?: string;
  /** This page's own name. */
  name?: string;
  /** What is a heading here: a page's name, or a panel's inside a page. */
  as?: "h1" | "h2";
  /** The way back: an address, or a step inside the page. */
  href?: string;
  onBack?: () => void;
  /** A portal's own kind of link (the school portal's Way). */
  via?: ComponentType<To>;
  backRef?: Ref<HTMLButtonElement>;
  /** The name is never cut: it goes on in a second line, and further when it must. For names people make up
   *  themselves, where two cut short could read the same ("Period 2 SAT..."). */
  whole?: boolean;
  /** Which screen shows it while the phone's bar and the desktop's are both drawn (Heading.tsx). */
  only?: "phone" | "desk";
};

const Plain = ({ href, className, label, children }: To) => (
  <Link href={href} className={className} aria-label={label}>
    {children}
  </Link>
);

export function PageBar({
  from,
  name,
  as: Name = "h1",
  href,
  onBack,
  via: To = Plain,
  backRef,
  whole,
  only,
}: PageBarProps) {
  const inside = (
    <>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M14.5 6.5L9 12l5.5 5.5" />
      </svg>
      {(from || !name) && <span>{from ?? "Back"}</span>}
    </>
  );
  const label = from ? `Back to ${from}` : "Back";
  return (
    <div className={s.bar} data-page-bar data-only={only} data-whole={whole || undefined}>
      {href ? (
        <To href={href} className={s.back} label={label}>
          {inside}
        </To>
      ) : (
        <button ref={backRef} type="button" className={s.back} aria-label={label} onClick={onBack}>
          {inside}
        </button>
      )}
      {name && (
        <Name className={s.name} title={name} data-after={from ? "" : undefined} key={name}>
          {name}
        </Name>
      )}
    </div>
  );
}
