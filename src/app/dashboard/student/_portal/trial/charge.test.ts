import { expect, it } from "vitest";
import { chargeLine, payLine } from "./charge";
import * as words from "./words";

it("keeps the day whole, and changes nothing else", () => {
  const now = new Date("2027-01-01T12:00:00Z");
  for (const term of ["month", "quarter", "year"] as const) {
    const line = chargeLine(term, now, "UTC");
    expect(line).toContain("January\u00a04");
    expect(line.replaceAll("\u00a0", " ")).toBe(words.chargeLine(term, now, "UTC"));
    expect(payLine(term)).toBe(words.payLine(term));
  }
});
