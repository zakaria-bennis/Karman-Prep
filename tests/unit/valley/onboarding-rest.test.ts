import { describe, expect, it } from "vitest";
import {
  GAP_AT,
  GAP_STEP,
  HELLO_AT,
  ONBOARDING_STEPS,
  RESERVE_GAP_AT,
  RESERVE_GAP_STEP,
  RESERVE_STEPS,
  flownAt,
  reserveBaseAt,
  reserveDriftAt,
} from "@/app/onboarding/_steps/shared";
// The fox's moments in /onboarding and in the reserve welcome flow (the hello, "Welcome. I'm Karman…" or
// "The seat is reserved…", and the gap line, "From 1200 to 1600…") sit on the valley (lib/valley, the home
// page's landscape) with no card behind them. Each must read from where it arrives to where it rests, by
// day and by night, with the ink the page gives there.
//
// Measured 2026-12-19 on the dev server with installed Chrome on this Mac's graphics chip, 1440x900 and
// 390x844, one run. Method: the valley held at the exact place (window.__flight) at two moments of its
// clouds, the words and their glow hidden, the screen photographed, each line's ink against the 10th and
// 90th percentile of the real pixels behind it; the worst of the two cloud moments. Every reading was taken
// in the page's own mode (#ks data-mode, `karman-site-theme`). By day the patch of mist behind the words
// (intake.css) is part of the picture; without it day read 1.5 to 3.4. The clouds drift, so a live moment
// can differ a little from these two. The words are Young Serif 400 at 24 px (390 wide) and 32 px (1440),
// large text: 3 to 1. Worst of the two sizes.
/** head: the headline (large text, 3 to 1); body: small text on the valley beside it (4.5 to 1), if any. */
type Reading = { ink: "night" | "day"; head: number; body?: number };
type Look = "dark" | "light";
type Moment = {
  /** Where it arrives and where it stops. */
  at: [number, number];
  /** Where the sweep found the words readable in both looks: the moment may move only within it. */
  readable: [number, number];
  dark: Reading[];
  light: Reading[];
};

const ONBOARDING = ONBOARDING_STEPS.length;

const MOMENTS: Record<string, Moment> = {
  // no drift: the page glides to the rest in about a second
  "sign-up hello": {
    at: [HELLO_AT, HELLO_AT],
    readable: [0, 0.05],
    dark: [{ ink: "night", head: 4.16 }],
    light: [{ ink: "day", head: 7.02 }],
  },
  "sign-up gap line": {
    at: [GAP_AT, GAP_AT],
    readable: [0.4, 0.44],
    dark: [{ ink: "night", head: 8.89 }],
    light: [{ ink: "day", head: 6.61 }],
  },
  // drifts RESERVE_DRIFT while on screen; worst of the readings from 0 to 0.05
  "reserve hello": {
    at: [reserveBaseAt(0), reserveBaseAt(0) + reserveDriftAt(0)],
    readable: [0, 0.05],
    dark: [{ ink: "night", head: 3.67 }],
    light: [{ ink: "day", head: 5.18 }],
  },
  // holds still, so the "Change the scores" link under it reads too
  "reserve gap line": {
    at: [reserveBaseAt(RESERVE_GAP_STEP), reserveBaseAt(RESERVE_GAP_STEP)],
    readable: [0.42, 0.44],
    dark: [{ ink: "night", head: 8.72, body: 9.18 }],
    light: [{ ink: "day", head: 5.81, body: 8.62 }],
  },
};

/** The ink the page gives a moment: dark words by day, and by night once the valley reaches its dawn by the
 *  sea (lib/valley/engine.ts: past 0.86); ivory words before that. */
const inkAt = (look: Look, p: number) => (look === "light" || p > 0.86 ? "day" : "night");

describe("where the sign-up and the reserve welcome rest on the valley", () => {
  it("knows which step shows the gap line in each flow", () => {
    expect(ONBOARDING_STEPS.indexOf("gap")).toBe(GAP_STEP);
    expect(RESERVE_STEPS.indexOf("gap")).toBe(RESERVE_GAP_STEP);
    expect(ONBOARDING_STEPS[0]).toBe("hello");
    expect(RESERVE_STEPS[0]).toBe("hello");
  });

  it("rests the sign-up's moments where they were measured", () => {
    expect(flownAt(0, ONBOARDING)).toBe(HELLO_AT);
    expect(flownAt(GAP_STEP, ONBOARDING)).toBeCloseTo(GAP_AT, 10);
  });

  it("flies on with every answer and lands by the sea", () => {
    const at = Array.from({ length: ONBOARDING }, (_, s) => flownAt(s, ONBOARDING));
    for (let s = 1; s < ONBOARDING; s++) expect(at[s]).toBeGreaterThan(at[s - 1]);
    expect(at.at(-1)).toBe(1);
  });

  it("flies the reserve welcome on with every step, and never past the end of the valley", () => {
    for (let s = 1; s < RESERVE_STEPS.length; s++)
      expect(reserveBaseAt(s)).toBeGreaterThan(reserveBaseAt(s - 1));
    const last = RESERVE_STEPS.length - 1;
    expect(reserveBaseAt(last) + reserveDriftAt(last)).toBeLessThanOrEqual(1);
  });

  it("holds the reserve gap line still, where the sign-up's rests", () => {
    expect(reserveDriftAt(RESERVE_GAP_STEP)).toBe(0);
    expect(RESERVE_GAP_AT).toBe(GAP_AT);
  });

  for (const [name, m] of Object.entries(MOMENTS)) {
    const [from, to] = m.at;
    it(`${name}: arrives and rests inside the range measured readable`, () => {
      expect(from).toBeGreaterThanOrEqual(m.readable[0] - 1e-9);
      expect(to).toBeLessThanOrEqual(m.readable[1] + 1e-9);
    });
    for (const look of ["dark", "light"] as const) {
      it(`${name}, ${look}: reads from arrival to rest, with the ink it gets`, () => {
        for (const p of [from, to]) expect(m[look].map((r) => r.ink)).toContain(inkAt(look, p));
        for (const r of m[look]) {
          expect(r.head).toBeGreaterThanOrEqual(3);
          if (r.body !== undefined) expect(r.body).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }

  // Thin: at night the hellos read 3.7 to 4.2 against a bar of 3, and fall under it by 0.09 (2.8). A change
  // to the valley's clouds or night (lib/valley/shader.ts) must be measured again here.
  it.todo(
    "hellos at night: re-measure the 3.7 to 4.2 margin after any change to the valley's shader"
  );
});
