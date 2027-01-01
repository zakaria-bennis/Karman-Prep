/*
 * A call time as the public form keeps it ("2026-12-23 4:30 pm", Central), said the way the admin says
 * every time, and whether it has passed. Pure.
 */
import { centralMoment } from "./workshop-rules";
import { yearOf } from "./year";

export function slotWords(
  slot: string | null,
  now: number
): { words: string; passed: boolean; at: number } | null {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{1,2}):(\d{2}) (am|pm)$/.exec(slot ?? "");
  if (!m) return null;
  const hour = (Number(m[2]) % 12) + (m[4] === "pm" ? 12 : 0);
  const at = centralMoment(m[1], `${String(hour).padStart(2, "0")}:${m[3]}`);
  if (at === null) return null;
  const words = new Date(at).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    ...yearOf(at, now),
    hour: "numeric",
    minute: "2-digit",
  });
  return { words, passed: at < now, at };
}
