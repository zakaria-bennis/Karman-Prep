// The school portal's small pieces, drawn on the server: a page's head, a way back, numbers at a
// glance, a person's initial, a smooth bar and an empty state. Styles in school.module.css.
import Link from "next/link";
import type { ReactNode } from "react";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import type { Need } from "@/lib/school/insights";
import s from "./school.module.css";

export function Head({
  title,
  back,
  actions,
}: {
  title: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className={s.head}>
      {back ? (
        <div className={s.where}>
          <Link href={back.href} className={s.whereBack} aria-label={`Back to ${back.label}`}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M14.500 6.500L9 12l5.500 5.500" />
            </svg>
          </Link>
          <span className={s.whereText}>
            <small>{back.label}</small>
            <h1>{title}</h1>
          </span>
        </div>
      ) : (
        <h1 className={shell.title}>{title}</h1>
      )}
      {actions && <div className={s.actions}>{actions}</div>}
    </header>
  );
}

export function Who({ name, need }: { name: string; need?: Need }) {
  return (
    <span className={s.who} data-need={need} aria-hidden="true">
      {name.trim().slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}

/** A smooth bar, 0 to 1. Its label is read out; the bar itself is a picture of it. */
export function Bar({ value, label, late }: { value: number; label: string; late?: boolean }) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <span
      className={s.bar}
      role="img"
      aria-label={label}
      data-tone={late ? "late" : undefined}
      style={{ "--v": v } as React.CSSProperties}
    >
      <i />
    </span>
  );
}

export function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
    </svg>
  );
}

const ART = {
  // a desk with an open book
  classes: (
    <>
      <path d="M14 52h68M22 52v14M74 52v14" />
      <path d="M30 50c6-6 12-6 18-2 6-4 12-4 18 2" />
      <path d="M48 48V34" />
      <path d="M30 50V36c6-6 12-6 18-2 6-4 12-4 18 2v14" fill="currentColor" fillOpacity="0.12" />
    </>
  ),
  // a page with rows and a tick
  homework: (
    <>
      <rect x="30" y="8" width="36" height="52" rx="6" fill="currentColor" fillOpacity="0.12" />
      <path d="M38 22h20M38 32h20M38 42h12" />
      <path d="M52 46l5 5 10-11" strokeWidth="2.4" />
    </>
  ),
  // a small chart rising
  chart: (
    <>
      <path d="M16 62h64" />
      <rect x="22" y="44" width="10" height="18" rx="3" fill="currentColor" fillOpacity="0.12" />
      <rect x="40" y="32" width="10" height="30" rx="3" fill="currentColor" fillOpacity="0.12" />
      <rect x="58" y="18" width="10" height="44" rx="3" fill="currentColor" fillOpacity="0.12" />
    </>
  ),
  // two people
  people: (
    <>
      <circle cx="36" cy="26" r="9" fill="currentColor" fillOpacity="0.12" />
      <circle cx="60" cy="28" r="8" />
      <path d="M20 60a16 16 0 0 1 32 0M50 58a13 13 0 0 1 26 0" />
    </>
  ),
  // a sun over the hills
  calm: (
    <>
      <path d="M30 50a18 18 0 0 1 36 0" fill="currentColor" fillOpacity="0.12" />
      <path d="M48 18v6M26 28l4 4M70 28l-4 4" />
      <path d="M12 56c12-6 22-6 36 0s24 6 36 0" />
    </>
  ),
};

export function Empty({
  art,
  title,
  children,
  action,
}: {
  art: keyof typeof ART;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={s.empty}>
      <svg viewBox="0 0 96 72" aria-hidden="true">
        {ART[art]}
      </svg>
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

const STATUS = {
  stuck: "Stuck",
  idle: "Quiet",
  new: "New",
  steady: "On track",
} as const;

/** One colored status: green on track, amber quiet or new, red stuck. */
export function Status({ need }: { need: Need }) {
  return (
    <span className={s.status} data-need={need}>
      <i aria-hidden="true" />
      {STATUS[need]}
    </span>
  );
}
