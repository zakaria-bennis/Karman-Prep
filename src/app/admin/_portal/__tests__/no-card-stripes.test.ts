// The founder's rule: a card is flat tinted glass, never a colored stripe down one side
// (2026-11-28, repeated). This keeps the admin portal's cards free of them.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOTS = ["src/app/admin", "src/components/admin"];
const STRIPE = [
  /border-(left|right):\s*\d+px\s+solid/,
  /\bborder-[lr]-[2-9]\b/,
  /\bborder(Left|Right)Color\b/,
];

function files(): string[] {
  return ROOTS.flatMap((root) =>
    (readdirSync(root, { recursive: true }) as string[])
      .filter((f) => /\.(css|tsx)$/.test(f) && !f.includes(".test."))
      .map((f) => join(root, f))
  );
}

describe("admin cards", () => {
  it("have no colored stripe down one side", () => {
    const hits = files().flatMap((f) =>
      readFileSync(f, "utf8")
        .split("\n")
        .flatMap((line, i) => (STRIPE.some((re) => re.test(line)) ? [`${f}:${i + 1}`] : []))
    );
    expect(hits).toEqual([]);
  });
});
