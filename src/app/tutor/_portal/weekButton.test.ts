// "This week" stands at the far end of the schedule's top line. The shell's own `.shell button { margin: 0 }` is
// stronger than one class, so the button's margin is asked for by a rule that is stronger still.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "schedule.module.css"), "utf8");

it("keeps the way back to this week off the count of sessions", () => {
  expect(css).toMatch(/\n\.board > header \.back \{\s*margin-left: auto;/);
  expect(css).not.toMatch(/\n\s*\.back \{/);
});
