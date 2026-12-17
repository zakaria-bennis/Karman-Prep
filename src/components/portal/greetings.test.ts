// The countdown lines the portal greets with on milestone days (founder: "One week to go.", replacing
// "One week. You've done the work."; the other four lines approved as they are).
import { describe, expect, it } from "vitest";
import { pickGreeting } from "./greetings";

const NOW = new Date(2026, 11, 9, 10);

describe("the milestone greetings", () => {
  it("says the founder's words a week out", () => {
    expect(pickGreeting(NOW, "Maya", 7)).toBe("One week to go.");
  });

  it("keeps the other four lines", () => {
    expect([100, 60, 30, 14].map((d) => pickGreeting(NOW, "Maya", d))).toEqual([
      "100 days to the SAT. Plenty of time, if you use it.",
      "Two months to go. This is where it adds up.",
      "30 days out. Every night counts now.",
      "Two weeks. Time to sharpen, not cram.",
    ]);
  });

  it("greets as usual on other days", () => {
    expect(pickGreeting(NOW, "Maya", 8)).not.toBe("One week to go.");
  });
});
