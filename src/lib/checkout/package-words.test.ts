import { describe, expect, it } from "vitest";
import { forStudent, justAddedLine, packageNext, packagePaid } from "./package-words";

describe("what a Private package's pages say", () => {
  it("names the student the hours are for, and no one when they pay themself", () => {
    expect(forStudent("Private 10", "Liam")).toBe("Private 10 for Liam");
    expect(forStudent("Private 10", null)).toBe("Private 10");
    expect(packagePaid(10, "Liam")).toContain("You paid {amount} for 10 hours for Liam.");
  });
  it("speaks of choosing a tutor only when there is none yet", () => {
    expect(packageNext("Liam", false)).toContain("we choose Liam's tutor");
    expect(packageNext(null, false)).toContain("we choose your tutor");
    expect(packageNext("Liam", true)).toContain("the same tutor");
    expect(packageNext(null, true)).toContain("with your tutor");
  });
  it("says that hours were just added, when and how many, before a second person pays", () => {
    const at = Date.parse("2027-01-01T18:05:00Z");
    expect(justAddedLine([], "Liam")).toBeNull();
    expect(justAddedLine([{ hours: 10, at }], "Liam")).toBe(
      "10 hours were just added for Liam, on January 1 at 12:05 PM Central. Pay here only if you want more."
    );
    expect(justAddedLine([{ hours: 1, at }], null)).toContain("1 hour was just added for you,");
    expect(
      justAddedLine(
        [
          { hours: 10, at },
          { hours: 2, at: at - 1 },
        ],
        "Liam"
      )
    ).toContain(
      "12 hours were added for Liam in the last day, the latest on January 1 at 12:05 PM"
    );
  });
});
