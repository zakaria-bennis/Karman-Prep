"use client";

// Small pieces the parent's screens share: dates written the friendly way, the kit's panel and empty
// state, and the next session laid on a living painted photograph (the Schedule
// tab's own scenes, src/app/dashboard/student/_portal/scenes).
import type { ReactNode } from "react";
import { Empty as KitEmpty, Panel, kit } from "@/components/portal-kit/kit";
import PhotoScene from "@/app/dashboard/student/_portal/SchedulePhoto";
import { pictureFor } from "@/app/dashboard/student/_portal/scenes/photos";
import { skyOf } from "@/app/dashboard/student/_portal/scheduleData";
import { useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import type { ChildView, SessionView } from "@/lib/parent/view";
import { joinOpen } from "@/lib/parent/join-window";
import { useChild, useParent } from "./context";
import styles from "./styles";
import { daysBetween } from "@/lib/dates/calendar-days";
import { DEVICE_CLOCK } from "@/lib/dates/own-clock";
import { useOwnClock } from "@/components/portal/FirstDraw";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";

/** "Today", "Tomorrow", "Thursday" within the week, else "Mar 4". */
export function dayWord(iso: string, now = Date.now(), clock = DEVICE_CLOCK): string {
  const d = clock.at(iso);
  // calendar days, not 24-hour steps: a day the clocks change is 23 or 25 hours long
  const diff = daysBetween(clock.at(now), d);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return d.toLocaleDateString("en-US", { weekday: "long" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const timeOf = (iso: string, clock = DEVICE_CLOCK) =>
  clock.at(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export const dateOf = (iso: string, clock = DEVICE_CLOCK) =>
  clock.at(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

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
export function More({ children, href }: { children: ReactNode; href: string }) {
  return (
    <a className={styles.more} href={href} target="_blank" rel="noreferrer">
      {children}
      {CHEVRON}
    </a>
  );
}

/** The open child, without the sessions that ended while the page stayed open. */
export function useChildNow(): ChildView {
  const child = useChild();
  const now = useClock(15_000);
  return { ...child, upcoming: child.upcoming.filter((s) => Date.parse(s.endsAt) > now) };
}

/** The next session or class, on the painted photograph of a place in that hour's light. */
export function NextSession({
  session,
  big = false,
  actions,
}: {
  session: SessionView;
  big?: boolean;
  /** What can be done about it until Join opens: while it runs there is nothing to move. */
  actions?: ReactNode;
}) {
  const now = useClock(5000);
  const clock = useOwnClock();
  const mounted = useMounted();
  const { dark, still } = useParent();
  const start = Date.parse(session.startsAt);
  const sky = skyOf(start);
  const picture = pictureFor(start, sky);
  const live = joinOpen(session.startsAt, session.endsAt, new Date(now));
  const what = session.kind === "1:1" ? "1:1 session" : "Class";
  return (
    <section
      className={styles.next}
      data-big={big || undefined}
      aria-label={`Next: ${what}, ${dayWord(session.startsAt, now, clock)} at ${timeOf(session.startsAt, clock)}`}
    >
      {/* which place, and in what light, only the device can say */}
      {!mounted ? null : still ? (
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
          {dayWord(session.startsAt, now, clock)}
          <span>{timeOf(session.startsAt, clock)}</span>
        </p>
        <div className={styles.overActions}>
          {live && session.joinUrl ? (
            <a className={kit.go} data-go href={session.joinUrl} target="_blank" rel="noreferrer">
              Join now
            </a>
          ) : null}
          {live ? null : actions}
        </div>
      </div>
    </section>
  );
}
