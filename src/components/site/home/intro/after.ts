// The live valley starts on the graphics card with a burst of work (shaders, pictures), which held the falling
// letters still for up to a fifth of a second (measured 2026-12-28). So it waits for the intro; the photograph
// of the same place is behind the letters meanwhile (SiteValley.tsx).
import { INTRO_FAILSAFE_MS } from "./boot";

/** Resolves at once when no intro is playing, else when it is over, or at the latest when its cover is gone. */
export function afterIntro(): Promise<void> {
  if (!document.documentElement.classList.contains("intro-on")) return Promise.resolve();
  return new Promise((done) => {
    const over = () => {
      clearTimeout(late);
      document.removeEventListener("karman:intro-done", over);
      done();
    };
    const late = setTimeout(over, INTRO_FAILSAFE_MS);
    document.addEventListener("karman:intro-done", over);
  });
}
