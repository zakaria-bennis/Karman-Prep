// @vitest-environment jsdom
// The challenge banner turns over with the challenge: at midnight Central (challengeDayKey), for
// every student, not at this browser's own midnight (review of PR 474, 2026-12-08).
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { firstToday } from "./HomeworkChallenge";

describe.each(["America/Chicago", "Asia/Tokyo"])("in %s", (zone) => {
  const was = process.env.TZ;
  beforeAll(() => void (process.env.TZ = zone));
  afterAll(() => void (process.env.TZ = was));
  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
  });

  it("comes up once per challenge day, and again when the next challenge starts", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2027-03-13T23:30:00Z") });
    expect(firstToday()).toBe(true);
    expect(firstToday()).toBe(false);
    vi.setSystemTime(Date.parse("2027-03-14T00:10:00Z")); // the UTC date changed: the same challenge
    expect(firstToday()).toBe(false);
    vi.setSystemTime(Date.parse("2027-03-14T06:10:00Z")); // past midnight Central: a new challenge
    expect(firstToday()).toBe(true);
    expect(firstToday(true)).toBe(true);
  });
});
