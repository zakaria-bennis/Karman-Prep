"use client";

// Small pieces the parent's screens share: dates written the friendly way, the kit's panel and empty
// state, and the next session laid on a living painted photograph (the Schedule
// tab's own scenes, src/app/dashboard/student/_portal/scenes).
import type { ReactNode } from "react";
import { Empty as KitEmpty, Panel } from "@/components/portal-kit/kit";
import PhotoScene from "@/app/dashboard/student/_portal/SchedulePhoto";
import { pictureFor } from "@/app/dashboard/student/_portal/scenes/photos";
import { skyOf } from "@/app/dashboard/student/_portal/scheduleData";
import type { SessionView } from "@/lib/parent/view";
import { joinOpen } from "@/lib/parent/join-window";
import { useParent } from "./context";
import styles from "./styles";
import { daysBetween } from "@/lib/dates/calendar-days";

/** "Today", "Tomorrow", "Thursday" within the week, else "Mar 4". */
export function dayWord(iso: string, now = Date.now()): string {
  const d = new Date(iso);
  // calendar days, not 24-hour steps: a day the clocks change is 23 or 25 hours long
  const diff = daysBetween(new Date(now), d);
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

/** A piece of glass with a short heading: the kit's panel, on the parent's thicker glass. */
export function Piece({
  title,
  action,
  children,
  className = "",
  label,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <Panel title={title} action={action} label={label} className={`${styles.piece} ${className}`}>
      {children}
    </Panel>
  );
}

/** Nothing to show yet: what will appear here, in one line. */
export function Empty({ children }: { children: ReactNode }) {
  return <KitEmpty>{children}</KitEmpty>;
}

const CHEVRON = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
  </svg>
);

/** The way to more, beside a panel's heading: plain words and a chevron. */
export function More({
  children,
  onClick,
  href,
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
}) {
  if (href)
    return (
      <a className={styles.more} href={href} target="_blank" rel="noreferrer">
        {children}
        {CHEVRON}
      </a>
    );
  return (
    <button type="button" className={styles.more} onClick={onClick}>
      {children}
      {CHEVRON}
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
