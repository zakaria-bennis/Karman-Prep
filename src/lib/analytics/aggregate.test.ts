import { describe, expect, it } from "vitest";
import { dayRange, timeByFeature } from "./aggregate";
import type { AnalyticsEvent } from "./funnel";

function e(over: Partial<AnalyticsEvent>): AnalyticsEvent {
  return {
    at: "2026-11-12T18:00:00.000Z",
    userId: "s1",
    anonId: "d1",
    sessionId: "v1",
    surface: "portal",
    path: "/dashboard/student",
    name: "page_view",
    props: {},
    ...over,
  };
}

const events: AnalyticsEvent[] = [
  e({}),
  e({ name: "page_time", props: { seconds: 120 } }),
  e({ at: "2026-11-12T18:05:00.000Z", path: "/learn/practice/:id" }),
  e({
    at: "2026-11-12T18:06:00.000Z",
    path: "/learn/practice/:id",
    name: "page_time",
    props: { seconds: 300 },
  }),
  e({
    at: "2026-11-12T18:07:00.000Z",
    path: "/learn/practice/:id",
    name: "question_viewed",
    props: { questionId: "q" },
  }),
  e({ userId: null, anonId: "x", sessionId: "v2", surface: "site", path: "/pricing" }),
];

describe("roll-ups", () => {
  it("sums visible time by feature", () => {
    expect(timeByFeature(events)).toEqual([
      { feature: "Practice", minutes: 5, people: 1 },
      { feature: "Student home", minutes: 2, people: 1 },
    ]);
  });

  it("lists whole calendar days, the oldest first and today last", () => {
    expect(dayRange(3, new Date("2026-11-12T03:00:00Z"))).toEqual([
      "2026-11-09",
      "2026-11-10",
      "2026-11-11",
    ]);
  });
});
