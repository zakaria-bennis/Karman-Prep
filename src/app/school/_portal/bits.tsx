// The school portal's small pieces, drawn on the server: a page's head and way back, a person's
// initials, and how much of a class is done. Larger figures are the kit's (src/components/portal-kit). Styles in school.module.css.
import type { CSSProperties, ReactNode } from "react";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { outOf } from "@/components/portal-kit/format";
import { Way } from "./Way";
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
        <div className={shell.where}>
          <Way href={back.href} className={shell.whereBack} label={`Back to ${back.label}`}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M14.500 6.500L9 12l5.500 5.500" />
            </svg>
          </Way>
          <div className={shell.whereText}>
            <small>{back.label}</small>
            <h1 className={shell.title}>{title}</h1>
          </div>
        </div>
      ) : (
        <h1 className={shell.title}>{title}</h1>
      )}
      {actions && <div className={s.actions}>{actions}</div>}
    </header>
  );
}

/** "AO" for Amara Osei. */
export const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .map((w) => [...w][0].toUpperCase())
    .join("") || "?";

export function Who({ name }: { name: string }) {
  return (
    <span className={s.who} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Chevron({ down }: { down?: boolean }) {
  return (
    <svg className={s.chev} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d={down ? "M6.500 9.500L12 15l5.500-5.500" : "M9.500 6.500L15 12l-5.500 5.500"} />
    </svg>
  );
}

/** How many have done something, as a small ring with the number inside. */
export function Done({ done, of, late }: { done: number; of: number; late?: boolean }) {
  return (
    <span
      className={s.done}
      data-late={late || undefined}
      role="img"
      aria-label={`${outOf(done, of)} finished`}
    >
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="19" />
        {/* a round end draws a dot even at nothing */}
        {done > 0 && (
          <circle
            cx="22"
            cy="22"
            r="19"
            pathLength={1}
            style={{ "--v": of ? done / of : 0 } as CSSProperties}
          />
        )}
      </svg>
      <b>{done}</b>
    </span>
  );
}

/** A ring's tone from its share: plain when most, warm near half, late when few. */
export const shareTone = (share: number): "late" | "warm" | undefined =>
  share >= 0.7 ? undefined : share >= 0.4 ? "warm" : "late";
