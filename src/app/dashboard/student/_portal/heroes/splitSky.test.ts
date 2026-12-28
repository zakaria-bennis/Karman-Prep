// The Library's seam runs whole from edge to edge (founder, 2026-12-27: "being cut off by the environment"): it is
// drawn after everything else in the scene, whatever is in front, and it is a line of its own color, not only light.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { SEAM } from "./splitSkyShaders";

vi.mock("./bookPages", () => ({ bookPages: vi.fn() }));
const { SEAM_ORDER } = await import("./splitSky");

it("draws the seam later than anything else in the scene", () => {
  const orders = readdirSync(import.meta.dirname)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
    .flatMap((f) => [
      ...readFileSync(join(import.meta.dirname, f), "utf8").matchAll(/renderOrder = (-?\d+)/g),
    ])
    .map((m) => Number(m[1]));
  expect(orders.length).toBeGreaterThan(5);
  expect(Math.max(...orders)).toBeLessThan(SEAM_ORDER);
});

it("gives the seam a color of its own, which covers what is under it", () => {
  expect(SEAM).toMatch(/core \* a\);/);
  expect(SEAM).not.toMatch(/step\(along/);
});
