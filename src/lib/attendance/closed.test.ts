// Whether a session past its end is over for good, by Zoom's record or the tutor's word. Made-up people.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
import { closedForGood } from "./closed";

const START = Date.parse("2027-01-05T22:00:00Z");
const at = (m: number) => new Date(START + m * 60_000).toISOString();
type Visit = [who: string, what: string, minute: number];
const ask = (visits: Visit[], more: object = {}, of?: object) =>
  closedForGood(
    memorySupabase({
      bookings: ["b1", "b2"].map((id) => ({
        ...{ id, status: "scheduled", scheduled_start: at(0), recap_email_sent: false },
        ...{ cohort_id: "c1", ...more },
      })),
      session_visits: visits.map(([who, what, m]) => ({ booking_id: "b2", who, what, at: at(m) })),
    }).client as never,
    (of as never) ?? { booking: "b2" }
  );

it("is over when the room was closed and nobody came back", async () => {
  expect(await ask([])).toBe(false);
  expect(await ask([["tutor", "in", 0]])).toBe(false);
  // opened to try it, before the start
  expect(await ask([["room", "out", -20]])).toBe(false);
  expect(
    await ask([
      ["tutor", "in", 0],
      ["room", "out", 64],
    ])
  ).toBe(true);
  expect(
    await ask([
      ["room", "out", 30],
      ["tutor", "in", 32],
    ])
  ).toBe(false);
});

it("is over when its status was sent, or it was decided", async () => {
  expect(await ask([], { recap_email_sent: true })).toBe(true);
  expect(await ask([], { status: "completed" })).toBe(true);
});

it("is over for a class when the room its seats share was closed", async () => {
  const of = { cohort: "c1", start: at(0) };
  expect(await ask([["tutor", "in", 0]], {}, of)).toBe(false);
  expect(await ask([["room", "out", 61]], {}, of)).toBe(true);
});
