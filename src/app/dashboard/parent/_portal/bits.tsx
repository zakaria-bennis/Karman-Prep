"use client";

// Small pieces the parent's screens share: dates written the friendly way, a piece of glass with a
// heading, an empty state, and the next session laid on a living painted photograph (the Schedule
// tab's own scenes, src/app/dashboard/student/_portal/scenes).
import type { ReactNode } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import PhotoScene from "@/app/dashboard/student/_portal/SchedulePhoto";
import { pictureFor } from "@/app/dashboard/student/_portal/scenes/photos";
import { skyOf } from "@/app/dashboard/student/_portal/scheduleData";
import type { SessionView } from "@/lib/parent/view";
import { joinOpen } from "@/lib/parent/join-window";
import { useParent } from "./context";
import styles from "./styles";

const DAY = 86_400_000;

/** "Today", "Tomorrow", "Thursday" within the week, else "Mar 4". */
export function dayWord(iso: string, now = Date.now()): string {
  const d = new Date(iso);
  const start = new Date(now).setHours(0, 0, 0, 0);
  const diff = Math.floor((new Date(d).setHours(0, 0, 0, 0) - start) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return d.toLocaleDateString("en-US", { weekday: "long" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export const dateOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** A piece of the student portal's glass with a short heading. */
export function Piece({
  title,
  action,
  children,
  className = "",
  tint,
  label,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  tint?: "good" | "warn" | "bad";
  label?: string;
}) {
  return (
    <section
      className={`${lib.glass} ${styles.piece} ${className}`}
      data-tint={tint}
      aria-label={label ?? title}
    >
      {(title || action) && (
        <header className={styles.head}>
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** Nothing to show yet: what will appear here, in one line. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>;
}

/** A plain button that reads as ink on the glass. */
export function Link({
  children,
  onClick,
  href,
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
}) {
  const arrow = (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
    </svg>
  );
  if (href)
    return (
      <a className={styles.more} href={href} target="_blank" rel="noreferrer">
        {children}
        {arrow}
      </a>
    );
  return (
    <button type="button" className={styles.more} onClick={onClick}>
      {children}
      {arrow}
    </button>
  );
}

/** The next session or class, on the painted photograph of a place in that hour's light. */
export function NextSession({
  session,
  big = false,
  actions,
}: {
  session: SessionView;
  big?: boolean;
  actions?: ReactNode;
}) {
  const { dark, still } = useParent();
  const start = Date.parse(session.startsAt);
  const sky = skyOf(start);
  const picture = pictureFor(start, sky);
  const live = session.joinUrl && joinOpen(session.startsAt, session.endsAt);
  const what = session.kind === "1:1" ? "1:1 session" : "Class";
  return (
    <section
      className={styles.next}
      data-big={big || undefined}
      aria-label={`Next: ${what}, ${dayWord(session.startsAt)} at ${timeOf(session.startsAt)}`}
    >
      {still ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.photo} src={picture.src} alt="" />
      ) : (
        <PhotoScene className={styles.photo} photo={picture} night={sky === "night" || dark} />
      )}
      <div className={styles.over}>
        <p className={styles.kind}>
          {what}
          {session.with ? ` with ${session.with}` : ""}
        </p>
        <p className={styles.when}>
          {dayWord(session.startsAt)}
          <span>{timeOf(session.startsAt)}</span>
        </p>
        <div className={styles.overActions}>
          {live && session.joinUrl ? (
            <a
              className={styles.go}
              data-go
              href={session.joinUrl}
              target="_blank"
              rel="noreferrer"
            >
              Join now
            </a>
          ) : null}
          {actions}
        </div>
      </div>
    </section>
  );
}

/** A smooth bar out of a whole, with its share written beside it. */
export function Bar({ share, label }: { share: number; label: string }) {
  const pct = Math.max(0, Math.min(1, share));
  return (
    <span className={styles.bar} role="img" aria-label={label}>
      <i style={{ transform: `scaleX(${pct})` }} />
    </span>
  );
}
