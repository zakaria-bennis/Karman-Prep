import { describe, expect, it } from "vitest";
import {
  GAP_AT,
  GAP_STEP,
  HELLO_AT,
  ONBOARDING_STEPS,
  RESERVE_GAP_STEP,
  RESERVE_STEPS,
  flownAt,
  reserveBaseAt,
  reserveDriftAt,
} from "@/app/onboarding/_steps/shared";
import { BRIGHT_FROM } from "@/lib/footage/frames";

// The fox's moments in /onboarding and in the reserve welcome flow (the hello, "Welcome. I'm Karman…" or
// "The seat is reserved…", and the gap line, "From 1200 to 1600…") sit on the filmed descent with no card
// behind them. Each must read from where it arrives to where it rests, in both films, with the ink the page
// gives there.
//
// Measured 2026-12-09 on the dev server (scripts/dev/footage-contrast.mjs method: the words hidden, each line
// against the 10th and 90th percentile of the real pixels behind it), 1440x900 and 390x844, one run each,
// swept every 0.01. Every reading logged the state it was taken in: the site's own mode (#ks data-mode, set by
// its switch, `karman-site-theme`), the film shown, and the words' ink; none was mixed. The words are Young
// Serif 400 at 24 px (390 wide) and 32 px (1440), large text: 3 to 1. Worst of the two sizes.
type Reading = { ink: "night" | "dawn" | "day"; head: number };
type Moment = {
  from: number;
  to: number;
  /** Where the sweep found the words readable in both films: the moment may move only within it. */
  readable: [number, number];
  dark: Reading[];
  light: Reading[];
};

const ONBOARDING = ONBOARDING_STEPS.length;

const MOMENTS: Record<string, Moment> = {
  // no drift: the page glides to the rest in about half a second
  "sign-up hello": {
    from: HELLO_AT,
    to: HELLO_AT,
    readable: [0.12, 0.18],
    dark: [{ ink: "night", head: 14.46 }],
    light: [{ ink: "day", head: 3.23 }],
  },
  "sign-up gap line": {
    from: flownAt(GAP_STEP - 1, ONBOARDING),
    to: GAP_AT,
    readable: [0.29, 0.37],
    dark: [{ ink: "dawn", head: 3.34 }],
    light: [{ ink: "day", head: 3.19 }],
  },
  // drifts RESERVE_DRIFT while on screen
  "reserve hello": {
    from: reserveBaseAt(0),
    to: reserveBaseAt(0) + reserveDriftAt(0),
    readable: [0.12, 0.18],
    dark: [{ ink: "night", head: 12.26 }],
    light: [{ ink: "day", head: 3.05 }],
  },
  // rests at 0.34 and drifts 0.01, so the small link under it reads too (see the todo below)
  "reserve gap line": {
    from: reserveBaseAt(RESERVE_GAP_STEP),
    to: reserveBaseAt(RESERVE_GAP_STEP) + reserveDriftAt(RESERVE_GAP_STEP),
    readable: [0.3, 0.36],
    dark: [{ ink: "dawn", head: 3.8 }],
    light: [{ ink: "day", head: 3.21 }],
  },
};

// Where the gap line rested before (0.5), the dark film is grey: 2.24 with dawn ink, 2.87 with night ink.
const OLD_GAP = { at: 0.5, night: 2.87, dawn: 2.24 };

const inkAt = (mode: "dark" | "light", p: number) =>
  mode === "light" ? "day" : p >= BRIGHT_FROM.dark ? "dawn" : "night";

describe("where the sign-up and the reserve welcome rest on the film", () => {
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

  it("goes down with every answer and lands in the valley", () => {
    const at = Array.from({ length: ONBOARDING }, (_, s) => flownAt(s, ONBOARDING));
    for (let s = 1; s < ONBOARDING; s++) expect(at[s]).toBeGreaterThan(at[s - 1]);
    expect(at.at(-1)).toBe(1);
  });

  it("drifts the reserve welcome down with every step", () => {
    for (let s = 1; s < RESERVE_STEPS.length; s++)
      expect(reserveBaseAt(s)).toBeGreaterThan(reserveBaseAt(s - 1));
  });

  for (const [name, m] of Object.entries(MOMENTS)) {
    it(`${name}: arrives and rests inside the range measured readable`, () => {
      expect(m.from).toBeGreaterThanOrEqual(m.readable[0] - 1e-9);
      expect(m.to).toBeLessThanOrEqual(m.readable[1] + 1e-9);
    });
    for (const mode of ["dark", "light"] as const) {
      const readings = m[mode];
      if (readings.length === 0) {
        it.todo(`${name}, ${mode} film: not measured`);
        continue;
      }
      it(`${name}, ${mode} film: reads from arrival to rest, with the ink it gets`, () => {
        for (const p of [m.from, m.to])
          expect(readings.map((r) => r.ink)).toContain(inkAt(mode, p));
        for (const r of readings) expect(r.head).toBeGreaterThanOrEqual(3);
      });
    }
  }

  // The "Change the scores" link under the reserve gap line is body text (15.5 px, 600): 4.5 to 1. It read
  // 1.9 to 3.6 in the dark film before it took the moment's ink and halo; not yet measured since.
  it.todo(
    "reserve gap line: the 'Change the scores' link reads 4.5 to 1 in both films, 0.33 to 0.36"
  );
  // Thin: the reserve hello in the light film reads 3.05 (0.12) to 3.61 (0.18) on a desktop and 3.15 to 3.47
  // on a phone, against a bar of 3. A re-encoded film must be measured again here.
  it.todo("reserve hello, light film: re-measure the thin 3.05 to 3.23 margin after any re-encode");

  it("no longer rests the gap line on the grey frames where neither ink reads", () => {
    expect(Math.max(OLD_GAP.night, OLD_GAP.dawn)).toBeLessThan(3);
    expect(GAP_AT).not.toBe(OLD_GAP.at);
  });
});
