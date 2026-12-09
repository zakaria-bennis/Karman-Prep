import { describe, expect, it } from "vitest";
import {
  GAP_AT,
  GAP_STEP,
  HELLO_AT,
  RESERVE_DRIFT,
  flownAt,
  reserveBaseAt,
} from "@/app/onboarding/_steps/shared";
import { BRIGHT_FROM } from "@/lib/footage/frames";

// The fox's moments in /onboarding and in the reserve welcome flow (the hello, "Welcome. I'm Karman…" or
// "The seat is reserved…", and the gap line, "From 1200 to 1600…") sit on the filmed descent with no card
// behind them. Each must read from where it arrives to where it rests, in both films, with the ink the page
// gives there.
//
// Measured 2026-12-09 on the dev server (scripts/dev/footage-contrast.mjs method: the words hidden, each line
// against the 10th and 90th percentile of the real pixels behind it), 1440x900 and 390x844, one run each.
// Every reading logged the state it was taken in: the site's own mode (#ks data-mode, set by its switch,
// `karman-site-theme`), the film shown, and the words' ink; none was mixed. The headline is Young Serif 400 at
// 24 to 32 px, large text (3 to 1); the line under it is body text (4.5 to 1). Worst of the two sizes.
type Reading = { ink: "night" | "dawn" | "day"; head: number; body: number };
type Moment = { from: number; to: number; dark: Reading[]; light: Reading[] };

const MOMENTS: Record<string, Moment> = {
  // no drift: the page glides to the rest in about half a second; read 0.4 s after load and at rest
  "sign-up hello": {
    from: HELLO_AT,
    to: HELLO_AT,
    dark: [{ ink: "night", head: 14.46, body: 11.49 }],
    light: [{ ink: "day", head: 3.8, body: 5.65 }],
  },
  "sign-up gap line": {
    from: flownAt(GAP_STEP - 1, 11),
    to: GAP_AT,
    dark: [{ ink: "dawn", head: 4.19, body: 11.49 }],
    light: [
      { ink: "day", head: 3.72, body: 5.65 },
      { ink: "day", head: 16.06, body: 5.65 },
    ],
  },
  // drifts RESERVE_DRIFT on screen: swept every 0.01 from arrival to rest
  "reserve hello": {
    from: reserveBaseAt(0),
    to: reserveBaseAt(0) + RESERVE_DRIFT,
    dark: [{ ink: "night", head: 14.46, body: 11.61 }],
    light: [{ ink: "day", head: 3.09, body: 5.65 }],
  },
  // dark, desktop only: arrival and rest of the gap words themselves
  "reserve gap line": {
    from: reserveBaseAt(3),
    to: reserveBaseAt(3) + RESERVE_DRIFT,
    dark: [
      { ink: "dawn", head: 5.54, body: 11.49 },
      { ink: "dawn", head: 3.47, body: 11.49 },
    ],
    light: [],
  },
};

// Where the gap line rested before (0.5), the dark film is grey: 2.24 with dawn ink, 2.87 with night ink.
const OLD_GAP = { at: 0.5, night: 2.87, dawn: 2.24 };

const inkAt = (mode: "dark" | "light", p: number) =>
  mode === "light" ? "day" : p >= BRIGHT_FROM.dark ? "dawn" : "night";

describe("where the sign-up and the reserve welcome rest on the film", () => {
  it("rests the sign-up's moments where they were measured", () => {
    expect(flownAt(0, 11)).toBe(HELLO_AT);
    expect(flownAt(GAP_STEP, 11)).toBeCloseTo(GAP_AT, 10);
  });

  it("goes down with every answer and lands in the valley", () => {
    const at = Array.from({ length: 11 }, (_, s) => flownAt(s, 11));
    for (let s = 1; s < 11; s++) expect(at[s]).toBeGreaterThan(at[s - 1]);
    expect(at.at(-1)).toBe(1);
  });

  it("drifts the reserve hello through 0.13 to 0.17 and the gap line into the sign-up's", () => {
    expect(reserveBaseAt(0)).toBeCloseTo(0.13, 10);
    expect(reserveBaseAt(3) + RESERVE_DRIFT).toBeCloseTo(GAP_AT, 10);
    for (let s = 1; s < 8; s++) expect(reserveBaseAt(s)).toBeGreaterThan(reserveBaseAt(s - 1));
  });

  for (const [name, m] of Object.entries(MOMENTS))
    for (const mode of ["dark", "light"] as const)
      it(`${name}, ${mode} film: reads from arrival to rest, with the ink it gets`, () => {
        const readings = m[mode];
        if (readings.length === 0) return; // not measured yet: listed as such in PR 469
        for (const p of [m.from, m.to])
          expect(readings.map((r) => r.ink)).toContain(inkAt(mode, p));
        for (const r of readings) {
          expect(r.head).toBeGreaterThanOrEqual(3);
          expect(r.body).toBeGreaterThanOrEqual(4.5);
        }
      });

  it("no longer rests the gap line on the grey frames where neither ink reads", () => {
    expect(Math.max(OLD_GAP.night, OLD_GAP.dawn)).toBeLessThan(3);
    expect(GAP_AT).not.toBe(OLD_GAP.at);
  });
});
