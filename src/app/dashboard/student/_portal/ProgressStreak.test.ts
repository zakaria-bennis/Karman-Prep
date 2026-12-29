import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { streakSays } from "./ProgressStreak";

describe("the line under the streak on Progress", () => {
  it("says how to light it, keep it or grow it, and how it stands against the longest", () => {
    expect(streakSays(0, 12, false)).toBe("Finish a task today to light it");
    expect(streakSays(6, 12, false)).toBe("Finish a task today to keep it");
    expect(streakSays(1, 1, true)).toBe("Finish a task tomorrow for day 2");
    expect(streakSays(6, 12, true)).toBe("Your longest is 12 days");
    expect(streakSays(19, 19, true)).toBe("Your longest yet");
  });
});
