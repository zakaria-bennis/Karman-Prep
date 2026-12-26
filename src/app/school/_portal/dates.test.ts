import { describe, expect, it } from "vitest";
import { ago, letterOf, today } from "./dates";

// 9:48 pm Central on December 1 is already December 2 in UTC
const evening = new Date("2026-12-02T03:48:00Z");
const morning = new Date("2026-12-01T15:00:00Z");

describe("a teacher's dates follow the Central day", () => {
  it("knows what day it is in the evening", () => {
    expect(today(evening)).toBe("2026-12-01");
    expect(today(morning)).toBe("2026-12-01");
  });

  it("names a day by its first letter", () => {
    expect(["2026-12-01", "2026-12-02", "2026-12-06"].map(letterOf)).toEqual(["T", "W", "S"]);
  });

  it("says how long ago something happened", () => {
    expect(ago(null, evening)).toBe("Not yet");
    // practiced at 7 pm Central today
    expect(ago("2026-12-02T01:00:00Z", evening)).toBe("Today");
    // practiced at 8 pm Central the day before
    expect(ago("2026-12-01T02:00:00Z", evening)).toBe("Yesterday");
    expect(ago("2026-11-28T18:00:00Z", evening)).toBe("3 days ago");
    // 8 pm Central on November 11 is already the 12th in UTC
    expect(ago("2026-11-12T02:00:00Z", evening)).toBe("Nov 11");
  });
});
