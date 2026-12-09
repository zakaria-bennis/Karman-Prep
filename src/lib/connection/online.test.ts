import { describe, expect, it } from "vitest";
import { COULD_NOT_REACH, OFFLINE_WAIT, failedToReach, isOnline, nextNotice } from "./online";

describe("isOnline", () => {
  it("is false only when the browser is certain", () => {
    expect(isOnline({ onLine: false })).toBe(false);
    expect(isOnline({ onLine: true })).toBe(true);
    expect(isOnline(undefined)).toBe(true);
  });
});

describe("nextNotice", () => {
  it("says offline whenever the connection is gone", () => {
    expect(nextNotice("none", false)).toBe("offline");
    expect(nextNotice("back", false)).toBe("offline");
  });

  it("says back online only after offline was shown", () => {
    expect(nextNotice("offline", true)).toBe("back");
    expect(nextNotice("none", true)).toBe("none");
    expect(nextNotice("back", true)).toBe("back");
  });
});

describe("failedToReach", () => {
  it("names the lost connection when that is the cause", () => {
    expect(failedToReach(false)).toBe(OFFLINE_WAIT);
    expect(failedToReach(true)).toBe(COULD_NOT_REACH);
  });
});
