import { describe, expect, it } from "vitest";
import { oldLink } from "./old-links";

const ID = "12b412d0-0fdb-4eaf-90ed-4df0d9b60345";

describe("oldLink", () => {
  it("sends settings, pay and billing to their pages", () => {
    expect(oldLink(["settings", "booking"])).toEqual({ kind: "url", url: "/tutor?page=account" });
    expect(oldLink(["settings", "payment"])).toEqual({ kind: "url", url: "/tutor?page=account" });
    expect(oldLink(["payouts"])).toEqual({ kind: "url", url: "/tutor?page=pay" });
    expect(oldLink(["earnings", "data"])).toEqual({ kind: "url", url: "/tutor?page=pay" });
    expect(oldLink(["billing"])).toEqual({ kind: "url", url: "/tutor?page=code" });
  });
  it("opens a class and a session's note", () => {
    expect(oldLink(["cohort", ID])).toEqual({ kind: "url", url: `/tutor?class=${ID}` });
    expect(oldLink(["sessions", ID, "status-draft"])).toEqual({ kind: "note", bookingId: ID });
    expect(oldLink(["sessions", "nope", "status-draft"])).toEqual({ kind: "url", url: "/tutor" });
  });
  it("opens a student from their old page and its tabs", () => {
    expect(oldLink(["user_2abc", "answers"])).toEqual({
      kind: "url",
      url: "/tutor?student=user_2abc",
    });
  });
  it("refuses anything else", () => {
    expect(oldLink(["../etc"])).toBeNull();
  });
});
