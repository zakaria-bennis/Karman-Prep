// Counts the stages of a flow on the in-memory database (memory-supabase.ts): how many round trips it
// waits for one after another. Every request takes one TRIP_MS of made-up time and at most six are in
// flight at once, as on a Cloudflare Worker, so the count is the same on every run and on every computer.
import { vi } from "vitest";

/** One round trip to the database, as the speed notes model it. */
export const TRIP_MS = 150;
/** Requests a Worker opens at once. */
export const SLOTS = 6;

/** The moment every flow runs at. The Daily 10's questions are chosen by the date, and on some days its last answer
 *  needs a trip fewer (December 31, 2026 did), which failed the count for everyone for that day. */
export const STAGES_NOW = new Date("2026-12-30T18:00:00Z");

const breath = () => new Promise<void>((go) => setImmediate(go));

/** Runs `work` on made-up time and says how many trips passed before it answered. */
export async function stagesOf<T>(work: () => Promise<T>): Promise<{ value: T; stages: number }> {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "performance", "Date"],
    now: STAGES_NOW,
  });
  try {
    let over = false;
    const answer = work().finally(() => (over = true));
    answer.catch(() => undefined);
    // whatever does not wait for the database runs to its end before the next trip passes
    const settle = async () => {
      for (let i = 0; i < 4; i++) await breath();
    };
    const trip = async () => {
      await vi.advanceTimersByTimeAsync(TRIP_MS);
      await settle();
    };
    let stages = 0;
    await settle();
    while (!over) {
      if (++stages > 100) throw new Error("the flow never answered");
      await trip();
    }
    // reads nobody waits for any more still end, uncounted, so the next flow starts with a free database
    while (vi.getTimerCount()) await trip();
    return { value: await answer, stages };
  } finally {
    vi.useRealTimers();
  }
}
