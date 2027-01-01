import { expect, it } from "vitest";
import { keptDaysOf } from "./kept-days";
import { streaks } from "./streak";
import { withPastZone, zoneAt } from "./zones";
import { vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }));

const CHICAGO = "America/Chicago";
const NEW_YORK = "America/New_York";
const none = { runs: [], challenges: [], plan: [], saved: [] };

it("a trip never breaks a streak: each day stays the day it was there", () => {
  // 8 PM, then 11:30 PM twice, in Chicago; New York has already turned the page on the late ones
  const times = [
    "2027-01-05T02:00:00Z",
    "2027-01-06T05:30:00Z",
    "2027-01-08T02:00:00Z",
    "2027-01-09T05:30:00Z",
  ];
  const past = withPastZone(undefined, CHICAGO, new Date("2027-01-09T18:00:00Z"));
  const days = keptDaysOf({ ...none, times, zone: zoneAt(past, NEW_YORK) });
  expect(days).toEqual(["2027-01-04", "2027-01-05", "2027-01-07", "2027-01-08"]);
  expect(streaks(days, "2027-01-09").current).toBe(4);
  // what following the zone alone would have done to the same days
  const moved = keptDaysOf({ ...none, times, zone: () => NEW_YORK });
  expect(moved).not.toEqual(days);
});

it("counts what comes after the trip by the new zone, and reads a broken list as none", () => {
  const past = withPastZone("nonsense", CHICAGO, new Date("2027-01-09T18:00:00Z"));
  const at = zoneAt(past, NEW_YORK);
  expect(at("2027-01-09T17:59:00Z")).toBe(CHICAGO);
  expect(at("2027-01-09T18:01:00Z")).toBe(NEW_YORK);
  expect(zoneAt([], null)("2027-01-09T18:01:00Z")).toBe(CHICAGO);
});
