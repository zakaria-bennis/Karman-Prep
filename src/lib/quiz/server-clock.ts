// The server's clock, read on a device whose own clock can be set while a timed module is open
// (exams: ExamModule.tsx and ExamBreak.tsx; time trials: RunPlay.tsx).
import { useCallback, useEffect, useRef } from "react";

/** How far the server's clock is ahead of this device's, from the server's own "now" sent with a
 *  view (0 when it sent none). Read the moment the view arrives. */
export function clockOffset(view: { serverNow?: string }, now = Date.now()): number {
  const server = view.serverNow ? Date.parse(view.serverNow) : NaN;
  return Number.isFinite(server) ? server - now : 0;
}

/** An answer's time, on the server's clock: never before the one it replaces, so a device clock set
 *  back does not make an answer look older than the one before it. */
export const givenAfter = (now: number, before: string | null | undefined): string =>
  new Date(Math.max(now, before ? Date.parse(before) + 1 : 0)).toISOString();

const LOOK_MS = 1_000;
const MOVED_MS = 2_000;
const AGAIN_MS = 5_000;

/** The device's clock against its stopwatch, which nobody can set. They part when the clock is set,
 *  and when the device sleeps (the stopwatch may stop then). */
const lead = () => Date.now() - performance.now();

/** Asks for the server's clock again (`reread`) once this device's own has moved. `read`: a new value
 *  each time the server's clock has been read. Returns whether the device's has moved since. */
export function useClockWatch(read: unknown, reread: () => Promise<unknown>): () => boolean {
  const last = useRef({ read, lead: lead() });
  if (last.current.read !== read) last.current = { read, lead: lead() };
  const moved = useCallback(() => Math.abs(lead() - last.current.lead) > MOVED_MS, []);
  const ask = useRef(reread);
  useEffect(() => {
    ask.current = reread;
  });
  useEffect(() => {
    let asking = false;
    const timer = setInterval(() => {
      if (asking || !moved()) return;
      asking = true;
      void ask
        .current()
        .catch(() => undefined)
        .finally(() => setTimeout(() => (asking = false), AGAIN_MS));
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [moved]);
  return moved;
}
