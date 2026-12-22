/*
 * The filmed world behind the portals and the quiz (founder, 2026-12-18: "a bird's perspective
 * traveling through an environment, and maybe even multiple different environments"; bright and
 * colorful by day, and by night too). Real drone and night-sky footage, slowed down, one place
 * dissolving into the next, and the last back into the first, so a 2.5 hour exam never sees a jump.
 * The files are in public/film (credits in public/film/CREDITS.md); `scripts/dev/film-build.py` cuts
 * them from the raw clips.
 */

export type FilmMode = "day" | "night";
export type FilmSize = "desktop" | "phone";

export interface FilmClip {
  /** File name without its folder or ending: public/film/<mode>-<size>-<id>.mp4 */
  id: string;
  /** Filmed from a fixed camera, so the picture is pushed in slowly while it plays. */
  push?: true;
}

export const FILM: Record<FilmMode, readonly FilmClip[]> = {
  day: [{ id: "01" }, { id: "02" }, { id: "03" }, { id: "04" }, { id: "05" }, { id: "06" }],
  night: [
    { id: "01" },
    { id: "02" },
    { id: "03", push: true },
    { id: "04" },
    { id: "05", push: true },
  ],
};

/** How long one place takes to dissolve into the next, in seconds. Long, so it reads as weather and
 *  never as a slide changing. Every clip is longer than twice this. */
export const DISSOLVE_S = 7;
/** Day turning to night (the mode switch) is somebody's own press, so it answers faster. */
export const MODE_DISSOLVE_S = 1.2;

/** Set on the page's root before it paints: how many visits this browser has made (portal-mode.ts). */
export const VISIT_ATTR = "data-kp-visit";
/** One place later each visit goes round every place of both films, since 5 and 6 share no factor. */
export const VISIT_ROUND = FILM.day.length * FILM.night.length;

/** The place a visit starts on (founder, 2026-12-22: "a new place each visit"). portal.css draws the
 *  same one's still picture. */
export const firstClip = (mode: FilmMode, visit: number): number => visit % FILM[mode].length;

export function filmUrl(mode: FilmMode, size: FilmSize, clip: FilmClip): string {
  return `/film/${mode}-${size}-${clip.id}.mp4`;
}

/** The clip after this one; the last is followed by the first. */
export function nextClip(mode: FilmMode, index: number): number {
  return (index + 1) % FILM[mode].length;
}
