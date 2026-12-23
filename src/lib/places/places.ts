/*
 * The places behind the portals and the quizzes (founder, 2026-12-23: our own, made from real scans, in place of
 * filmed clips). A visit stays in one of them from the first screen to the last, so a 2.5 hour exam never sees a
 * change; the next visit starts in the next one (founder, 2026-12-22: "a new place each visit"). Each has its
 * files in public/places/<name> and its still pictures in components/portal/places.css.
 */
import type { LoadPlace } from "./kit";

export const PLACES: readonly { name: string; load: () => Promise<{ load: LoadPlace }> }[] = [
  { name: "clouds", load: () => import("./clouds/scene") },
];
