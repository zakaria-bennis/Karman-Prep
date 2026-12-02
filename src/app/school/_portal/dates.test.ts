import { describe, expect, it } from "vitest";
import { ago, due, inDays, today } from "./dates";

// 9:48 pm Central on December 1 is already December 2 in UTC
const evening = new Date("2026-12-02T03:48:00Z");
const morning = new Date("2026-12-01T15:00:00Z");

describe("a teacher's dates follow the Central day", () => {
  it("knows what day it is in the evening", () => {
    expect(today(evening)).toBe("2026-12-01");
    expect(today(morning)).toBe("2026-12-01");
    expect(inDays(1, evening)).toBe("2026-12-02");
    expect(inDays(7, evening)).toBe("2026-12-08");
  });

  it("says when homework is due, the same in the morning and the evening", () => {
    for (const now of [morning, evening]) {
      expect(due("2026-12-01", now)).toBe("Due today");
      expect(due("2026-12-02", now)).toBe("Due tomorrow");
      expect(due("2026-12-04", now)).toBe("Due Fri");
      expect(due("2026-12-15", now)).toBe("Due Dec 15");
      expect(due("2026-11-30", now)).toBe("Was due Nov 30");
    }
  });

  it("says how long ago something happened", () => {
    expect(ago(null, evening)).toBe("Not yet");
    // practiced at 7 pm Central today
    expect(ago("2026-12-02T01:00:00Z", evening)).toBe("Today");
    // practiced at 8 pm Central the day before
    expect(ago("2026-12-01T02:00:00Z", evening)).toBe("Yesterday");
    expect(ago("2026-11-28T18:00:00Z", evening)).toBe("3 days ago");
  });
});
