// A parent's package goes on a connected student's account: the only one, or the one picked. Never
// the parent's own account, never a student who is not theirs.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { pickStudent } = await import("./for-student");

const ANA = { id: "a-uuid", clerkId: "user_ana" };
const BEN = { id: "b-uuid", clerkId: "user_ben" };

describe("pickStudent", () => {
  it("takes the only connected student", () => {
    expect(pickStudent([ANA], "private-10", undefined)).toEqual({
      ok: true,
      clerkId: "user_ana",
      studentId: "a-uuid",
    });
  });

  it("takes the one picked, among two or more", () => {
    expect(pickStudent([ANA, BEN], "private-20", "b-uuid")).toMatchObject({ clerkId: "user_ben" });
  });

  it("asks which one when two or more and none is picked", () => {
    expect(pickStudent([ANA, BEN], "private-10", undefined)).toMatchObject({
      ok: false,
      redirect: "/dashboard/parent?page=account&buy=private-10",
    });
  });

  it("asks too when only one of a parent's students can have hours", () => {
    expect(pickStudent([ANA], "private-10", undefined, 3)).toMatchObject({ ok: false });
    expect(pickStudent([ANA], "private-10", "a-uuid", 3)).toMatchObject({ clerkId: "user_ana" });
  });

  it("refuses a student who is not connected to this parent", () => {
    expect(pickStudent([ANA], "private-10", "someone-else")).toMatchObject({ ok: false });
  });

  it("sends a parent with no student to connect one first", () => {
    expect(pickStudent([], "private-20", undefined)).toMatchObject({
      ok: false,
      redirect: "/dashboard/parent?buy=private-20",
    });
  });
});
