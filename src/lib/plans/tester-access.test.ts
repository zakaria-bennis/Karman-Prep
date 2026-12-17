import { describe, expect, it } from "vitest";
import { mayUseTesterSwitch } from "./tester";

describe("mayUseTesterSwitch", () => {
  it("lets staff and the local stand-in accounts use the switch", () => {
    expect(mayUseTesterSwitch("admin", "user_abc")).toBe(true);
    expect(mayUseTesterSwitch("student", "dev_seed_student_free")).toBe(true);
  });
  it("keeps every other account on the plan it paid for", () => {
    expect(mayUseTesterSwitch("student", "user_abc")).toBe(false);
    expect(mayUseTesterSwitch(null, "user_abc")).toBe(false);
  });
});
