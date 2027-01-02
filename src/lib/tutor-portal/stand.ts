// Where a class or a workshop that is over stands, for its tutor: Zoom's record says whether it was held, and an admin
// what the record leaves unclear (src/lib/attendance/rooms.ts). Pure, so it is unit-tested (stand.test.ts).
import type { RoomState } from "@/lib/attendance/room-read";

export type Stand =
  | "held"
  /** An admin is looking at whether it was held. */
  | "checking"
  | "not_held"
  /** Zoom's last word can take two hours, and the hourly look comes after it. */
  | "waiting"
  /** Nothing is known of it, and nothing will come. */
  | "unknown";

export const STAND_WORDS: Record<Exclude<Stand, "held">, string> = {
  checking: "An admin is checking this",
  not_held: "Not held",
  waiting: "Zoom's record isn't in yet",
  unknown: "No record of it",
};

const WAITS_MS = 4 * 60 * 60_000;

/** Zoom's last word of it can still come. */
export const waits = (end: string, now: number) => now - Date.parse(end) < WAITS_MS;

/** Null while it is not over. */
export function standOf(
  of: { end: string; held: boolean },
  state: Pick<RoomState, "checking" | "notHeld"> | undefined,
  now: number
): Stand | null {
  if (now < Date.parse(of.end)) return null;
  if (of.held) return "held";
  if (state?.checking) return "checking";
  if (state?.notHeld) return "not_held";
  return waits(of.end, now) ? "waiting" : "unknown";
}
