import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { keepWeeklyWorkshops, weeklyWorkshops, WORKSHOP_TOPICS } from "./weekly";

const at = (iso: string) => Date.parse(iso);

describe("the weekly workshop", () => {
  it("starts on Sunday, January 3, 2027 at 5 pm Central, for an hour", () => {
    const [first, second] = weeklyWorkshops(at("2026-12-22T12:00:00Z"));
    expect(first).toEqual({
      key: "weekly-2027-01-03",
      title: "The grammar rules the SAT asks most",
      startsAt: "2027-01-03T23:00:00.000Z",
      endsAt: "2027-01-04T00:00:00.000Z",
    });
    expect(second.key).toBe("weekly-2027-01-10");
  });
  it("stays at 5 pm on the wall through a clock change, that Sunday included", () => {
    const march = weeklyWorkshops(at("2027-03-08T12:00:00Z"));
    expect(march[0].key).toBe("weekly-2027-03-14");
    expect(march[0].startsAt).toBe("2027-03-14T22:00:00.000Z");
    expect(weeklyWorkshops(at("2027-11-02T12:00:00Z"))[0].startsAt).toBe(
      "2027-11-07T23:00:00.000Z"
    );
  });
  it("keeps today's until it is over, then moves to next week", () => {
    expect(weeklyWorkshops(at("2027-01-03T23:30:00Z"))[0].key).toBe("weekly-2027-01-03");
    expect(weeklyWorkshops(at("2027-01-04T00:00:00Z"))[0].key).toBe("weekly-2027-01-10");
  });
  it("goes round the topics, one a week", () => {
    const [w] = weeklyWorkshops(at("2027-02-05T12:00:00Z"));
    expect(w.key).toBe("weekly-2027-02-07");
    expect(w.title).toBe(WORKSHOP_TOPICS[0]);
  });
  it("never writes over a Sunday that is already on the calendar", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    await keepWeeklyWorkshops(
      { from: () => ({ upsert }) } as unknown as SupabaseClient,
      at("2026-12-31T06:00:00Z")
    );
    expect(upsert.mock.calls[0][0]).toHaveLength(4);
    expect(upsert.mock.calls[0][1]).toEqual({ onConflict: "series_key", ignoreDuplicates: true });
  });
});
