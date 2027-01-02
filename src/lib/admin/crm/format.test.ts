import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dayLabel } from "./format";

beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-30T18:00:00Z") }));
afterEach(() => void vi.useRealTimers());

it("says the year of a follow-up in another one", () => {
  expect(dayLabel("2026-12-31")).toBe("Dec 31");
  expect(dayLabel("2027-12-31")).toBe("Dec 31, 2027");
});
