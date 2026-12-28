// What the Library's scene is made of, fetched when it is opened (LibraryHero.tsx), or ahead of that once another page of
// the portal is calm (../bringAhead.ts).
export const loadStage = () => import("./stage");
export const loadScene = () => import("./splitSky");
export const loadPress = () => import("./press");
export const loadMotion = () => import("gsap");

/** Every picture and shape it shows (public/library). */
export const FILES = [
  "book-page-left.webp",
  "book-page-right.webp",
  "book-body-left.webp",
  "book-body-right.webp",
  "book-left.bin",
  "book-right.bin",
  "observatory-moon.webp",
  "observatory-lamp.webp",
].map((name) => `/library/${name}`);
