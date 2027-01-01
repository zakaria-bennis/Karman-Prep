// What the free practice test page and the two AI helpers say about the test (founder, 2026-12-31): its score is
// "your true score", and how hard it is beside the SAT is not talked about, either way.
import { expect, it } from "vitest";
import { karmanFacts } from "@/lib/chat-assistant/facts";
import { FREE_TEST } from "./free-test-copy";

it("promises the true score, and never sets the test's difficulty beside the SAT's", () => {
  expect(FREE_TEST.text).toContain("your true score");
  const asked = FREE_TEST.know.items.flat().join(" ");
  expect(asked).not.toMatch(/\bhard|tough|difficult|eas(y|ier)\b/i);
});

it("tells the AI helpers not to compare them, and where a person answers", () => {
  const rule = karmanFacts(new Date("2027-01-01T12:00:00Z"), true)
    .split("\n")
    .find((l) => l.startsWith("How hard our practice tests are"));
  expect(rule).toContain("never say they are easier, harder or the same");
  expect(rule).toMatch(/\S+@\S+/);
});
