/*
 * What one page of the endless world hands the next in the same tab (founder, 2026-11-28: "one
 * continuous landscape between the questionnaire and the exam, and the exam and the results screen").
 * Kept in sessionStorage, so it lives as long as the tab:
 *
 * - how far the camera has flown, and the world's own clock (the clouds, the water and the birds), so the
 *   next page starts exactly where this one stopped;
 * - when the sky began to settle, and in which mode, so the time of day carries on;
 * - a still of the last picture, so a new page shows the same view from its first paint while its own
 *   landscape loads (STILL_BOOT, run in the page's head; quiz-shell.module.css draws it).
 *
 * Private browsing may refuse storage: then each page simply starts its own flight.
 */

const FLOWN_KEY = "kp-flown";
const SKY_KEY = "kp-sky";
const CLOCK_KEY = "kp-clock";
const STILL_KEY = "kp-still";
/** A still older than this is not shown: the live sky has moved on from it. */
const STILL_MS = 60_000;

const read = (key: string): unknown => {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private browsing, or full: the next page starts its own flight */
  }
};

/** How far this tab has flown through the endless world, if it has. */
export function keptFlown(): number | null {
  const v = read(FLOWN_KEY);
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
}

/** The world's clock, in seconds, where the last page left it. */
export function keptClock(): number | null {
  const v = read(CLOCK_KEY);
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
}

/** When this tab's sky began to settle, and in which mode. */
export function keptSky(): { at: number; dark: boolean } | null {
  const v = read(SKY_KEY) as { at?: unknown; dark?: unknown } | null;
  return v && typeof v.at === "number" && typeof v.dark === "boolean"
    ? { at: v.at, dark: v.dark }
    : null;
}

export function keepSky(sky: { at: number; dark: boolean }) {
  write(SKY_KEY, sky);
}

/** Leaves the camera, the clock and (when there is one) a still of the last picture for the next page. */
export function keepWorld(
  flown: number,
  clock: number,
  still: { url: string; dark: boolean } | null
) {
  write(FLOWN_KEY, flown);
  write(CLOCK_KEY, clock);
  if (still) write(STILL_KEY, { ...still, at: Date.now() });
}

/**
 * Runs in the head before the first paint: a recent still in the mode this page will open in becomes
 * `--kp-still` on the root, which the quiz world draws under its canvas until the live picture is up. The
 * mode is worked out as QuizWorld does (the site's switch, then the device).
 */
export const STILL_BOOT = `try{var s=JSON.parse(sessionStorage.getItem(${JSON.stringify(STILL_KEY)})||"null");if(s&&s.url&&Date.now()-s.at<${STILL_MS}){var m=localStorage.getItem("karman-site-theme");var d=m==="dark"||(m!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);if(d===s.dark)document.documentElement.style.setProperty("--kp-still",'url("'+s.url+'")')}}catch(e){}`;
