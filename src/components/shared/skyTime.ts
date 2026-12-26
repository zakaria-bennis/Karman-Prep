// When the page follows the sun and moon switch (founder, 2026-12-23: "a one-to-one replica" of a film he sent). In the
// film the page does not change at the press: it goes dark as the sun is covered, and light again as the ring breaks.
// Both waits, and the fade, were measured from the film, frame by frame.

/** Milliseconds from the press until the page begins to change. */
export const SKY_WAIT = { dark: 1070, light: 2630 } as const;

/** With motion reduced, by the device or in Settings, the page changes at the press. */
export const skyStill = () =>
  document.querySelector("[data-kp-still]") !== null ||
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true);
