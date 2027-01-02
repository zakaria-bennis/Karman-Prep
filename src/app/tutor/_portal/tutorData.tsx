"use client";

// The signed-in tutor's data from the server (src/lib/tutor-portal/load.ts), and the small words
// every page uses for times. Times are the tutor's own (the browser's clock), never with a zone.
import { createContext, useContext, type ReactNode } from "react";
import { DOOR_MINUTES } from "@/lib/attendance/rules";
import type { RosterStudent, TutorData } from "@/lib/tutor-portal/types";

const Ctx = createContext<TutorData | null>(null);

const Viewer = createContext<string | null>(null);

export function TutorProvider({
  data,
  viewer = null,
  children,
}: {
  data: TutorData;
  /** Whose portal it is (clerk id): what this browser keeps for them is kept under it. */
  viewer?: string | null;
  children: ReactNode;
}) {
  return (
    <Viewer.Provider value={viewer}>
      <Ctx.Provider value={data}>{children}</Ctx.Provider>
    </Viewer.Provider>
  );
}
export const useTutorViewer = () => useContext(Viewer);

export function useTutor(): TutorData {
  const data = useContext(Ctx);
  if (!data) throw new Error("useTutor outside the tutor portal");
  return data;
}

export function useStudentById(): (id: string | null) => RosterStudent | undefined {
  const { students } = useTutor();
  return (id) => (id ? students.find((s) => s.id === id || s.clerkId === id) : undefined);
}

const DAY = 86_400_000;
/** A session's door opens ten minutes before it: Start on Zoom becomes the main button. */
export const DOOR_MS = DOOR_MINUTES * 60_000;
const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);

/** The day a time falls on in a zone, as that day's own midnight in UTC. */
const dayOf = (t: number, zone: string) =>
  Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: zone }));

/** Days from today to a time: 0 today, 1 tomorrow, -1 yesterday. In `zone`, for the server's picture of a page
 *  (useWhen.ts); without it, on this browser's own clock. */
export const daysFrom = (iso: string, now = Date.now(), zone?: string) =>
  Math.round(
    (zone
      ? dayOf(Date.parse(iso), zone) - dayOf(now, zone)
      : midnight(Date.parse(iso)) - midnight(now)) / DAY
  );

/** The space before AM and PM is a plain one: the server's and the browser's are not the same kind. */
export const clock = (iso: string, zone?: string) =>
  new Date(iso)
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone })
    .replace(/\s/, " ");

/** "4h 23m", "2h", "45m" */
export const hoursOf = (min: number) =>
  min >= 60 ? `${Math.floor(min / 60)}h ${min % 60 ? `${min % 60}m` : ""}`.trim() : `${min}m`;

/** "Today", "Tomorrow", "Saturday" within a week, else "Dec 5". */
export function dayWord(iso: string, now = Date.now(), zone?: string): string {
  const d = daysFrom(iso, now, zone);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d === -1) return "Yesterday";
  const as = (how: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleDateString("en-US", { ...how, timeZone: zone });
  return d > 1 && d < 7 ? as({ weekday: "long" }) : as({ month: "short", day: "numeric" });
}

/** "Today at 5 PM", "Thursday at 2:30 PM". */
export const dayAt = (iso: string, now = Date.now()) =>
  // the hour and its PM never part at the end of a line
  `${dayWord(iso, now)} at ${clock(iso).replace(":00", "").replace(/\s/, "\u00a0")}`;

/** The day word inside a sentence: "due today", "due Saturday", "due Dec 5". */
export function dayIn(iso: string, now = Date.now(), zone?: string): string {
  const w = dayWord(iso, now, zone);
  return ["Today", "Tomorrow", "Yesterday"].includes(w) ? w.toLowerCase() : w;
}

export const dateLong = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

/** How long ago, in a word or two: "Today", "2 days ago", "3 weeks ago", "Not yet". */
export function ago(iso: string | null, now = Date.now(), zone?: string): string {
  if (!iso) return "Not yet";
  const d = -daysFrom(iso, now, zone);
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 14) return `${d} days ago`;
  return `${Math.round(d / 7)} weeks ago`;
}

/** "In 2h 10m", "In 25 min", "Now". */
export function until(iso: string, now = Date.now()): string {
  const min = Math.round((Date.parse(iso) - now) / 60_000);
  if (min <= 0) return "Now";
  if (min < 60) return `In ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `In ${h}h${min % 60 ? ` ${min % 60}m` : ""}`;
  const days = Math.round(h / 24);
  return `In ${days} ${days === 1 ? "day" : "days"}`;
}

/** A soft color of its own for each person's initial, the same every time. */
export function tintOf(name: string): string {
  let n = 0;
  for (const c of name) n = (n * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${n} 45% 46%)`;
}

export function Face({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "grid",
        placeItems: "center",
        flex: "none",
        width: size,
        height: size,
        borderRadius: "50%",
        background: tintOf(name),
        color: "#fffdf8",
        font: `700 ${Math.round(size * 0.42)}px/1 var(--font-sans)`,
      }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
