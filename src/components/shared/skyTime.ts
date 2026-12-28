// When the page follows the sun and moon switch. The switch plays a film the founder sent (2026-12-23), where the page
// does not change at the press: it goes dark as the sun is covered, and light again as the ring breaks. The film ran
// four seconds; he asked for it quick (2026-12-26: "react like a normal button ... while still maintaining its
// charm"), so the same film now plays in under a second and the page follows almost at once.

/** Milliseconds from the press until the page begins to change. */
export const SKY_WAIT = { dark: 180, light: 240 } as const;

/** Milliseconds the page takes to fade from one light to the other (sky-switch.css, painted.css and the valley's
 *  TURN_MS keep the same time). */
export const SKY_FADE = 650;

/** With motion reduced, by the device or in Settings, the page changes at the press. */
export const skyStill = () =>
  document.querySelector("[data-kp-still]") !== null ||
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true);
