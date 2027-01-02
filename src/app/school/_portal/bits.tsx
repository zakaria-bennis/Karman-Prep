// The school portal's small pieces, drawn on the server: a page's head and way back, a person's
// initials, and how much of a class is done. Larger figures are the kit's (src/components/portal-kit). Styles in school.module.css.
import type { CSSProperties, ReactNode } from "react";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { count, outOf } from "@/components/portal-kit/format";
import { PageBar } from "@/components/portal-kit/PageBar";
import { Way } from "./Way";
import h from "./head.module.css";
import s from "./school.module.css";

export function Head({
  title,
  back,
  actions,
  under,
}: {
  title: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
  /** On a phone the actions have a full line of their own under the name. */
  under?: boolean;
}) {
  return (
    <header
      className={`${s.head} ${h.head} ${under ? h.under : ""}`}
      data-words={title.split(/\s+/).every((w) => w.length <= 20) || undefined}
    >
      {back ? (
        <PageBar from={back.label} href={back.href} via={Way} name={title} whole />
      ) : (
        <h1 className={shell.title}>{title}</h1>
      )}
      {actions && <div className={`${s.actions} ${h.row}`}>{actions}</div>}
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

/** How many skills a search found, read out as the list changes; `n` is null while nothing is typed. */
export function Found({ n }: { n: number | null }) {
  return (
    <p className="sr-only" role="status">
      {n === null ? "" : n ? `${n} ${n === 1 ? "skill" : "skills"} found` : "No skill by that name"}
    </p>
  );
}

/** How many have done something, as a small ring with the number inside. */
export function Done({
  done,
  of,
  quiet,
  late,
}: {
  done: number;
  of: number;
  /** The words beside it say the same count: it is not read out too. */
  quiet?: boolean;
  late?: boolean;
}) {
  return (
    <span
      className={s.done}
      data-late={late || undefined}
      role="img"
      aria-hidden={quiet}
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
      <b>{count(done)}</b>
    </span>
  );
}

/** A ring's tone from its share: plain when most, warm near half, late when few. */
export const shareTone = (share: number): "late" | "warm" | undefined =>
  share >= 0.7 ? undefined : share >= 0.4 ? "warm" : "late";
