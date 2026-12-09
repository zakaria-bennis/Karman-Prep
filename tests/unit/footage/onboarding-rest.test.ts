import { describe, expect, it } from "vitest";
import { GAP_AT, GAP_STEP, HELLO_AT, flownAt } from "@/app/onboarding/_steps/shared";
import { BRIGHT_FROM } from "@/lib/footage/frames";

// The fox's two moments in /onboarding ("Welcome. I'm Karman…" and the gap line "From 1200 to 1600…") sit
// on the filmed descent with no card behind them. Each must rest where its words were measured to read, in
// both films, with the ink the page gives there.
//
// Measured 2026-12-09 on the dev server (scripts/dev/footage-contrast.mjs method: the words hidden, each
// line against the 10th and 90th percentile of the real pixels behind it), 1440x900 and 390x844, one run.
// Worst line of each kind; the headline is large text (3 to 1), the line under it body text (4.5 to 1).
// A rest moved to a point with no reading here fails until it is measured.
type Reading = { ink: "night" | "dawn" | "day"; head: number; body: number };
const MEASURED: Record<"dark" | "light", Record<number, Reading>> = {
  dark: {
    0.15: { ink: "night", head: 14.46, body: 11.49 },
    0.35: { ink: "dawn", head: 4.19, body: 11.49 },
  },
  light: {
    0.15: { ink: "day", head: 3.8, body: 5.65 },
    0.35: { ink: "day", head: 16.06, body: 5.65 },
  },
};

// The same descent under the gap line, at every 0.05, so a rest is never chosen on a grey frame again
// (dark film, worst of desktop and phone; the light film keeps dark ink all the way down).
// At 0.5, where the gap line rested before, it read 2.24 with dawn ink and 2.87 with night ink.
const GAP_SWEEP_DARK = { 0.5: { night: 2.87, dawn: 2.24 }, 0.35: { night: 2.63, dawn: 4.19 } };

const STEPS = 11;
const inkAt = (mode: "dark" | "light", p: number) =>
  mode === "light" ? "day" : p >= BRIGHT_FROM.dark ? "dawn" : "night";

describe("where the sign-up rests on the film", () => {
  it("rests the hello and the gap line where they were measured", () => {
    expect(flownAt(0, STEPS)).toBe(HELLO_AT);
    expect(flownAt(GAP_STEP, STEPS)).toBeCloseTo(GAP_AT, 10);
  });

  it("goes down with every answer and lands in the valley", () => {
    const at = Array.from({ length: STEPS }, (_, s) => flownAt(s, STEPS));
    for (let s = 1; s < STEPS; s++) expect(at[s]).toBeGreaterThan(at[s - 1]);
    expect(at.at(-1)).toBe(1);
  });

  for (const mode of ["dark", "light"] as const)
    for (const [name, p] of [
      ["hello", HELLO_AT],
      ["gap line", GAP_AT],
    ] as const)
      it(`reads at the ${name}'s resting point in the ${mode} film, with the ink it gets`, () => {
        const r = MEASURED[mode][p];
        expect(r, `no reading at ${p} in the ${mode} film: measure it first`).toBeDefined();
        expect(inkAt(mode, p)).toBe(r.ink);
        expect(r.head).toBeGreaterThanOrEqual(3);
        expect(r.body).toBeGreaterThanOrEqual(4.5);
      });

  it("no longer rests the gap line on the grey frames where neither ink reads", () => {
    expect(Math.max(...Object.values(GAP_SWEEP_DARK[0.5]))).toBeLessThan(3);
    expect(GAP_AT).not.toBe(0.5);
  });
});
