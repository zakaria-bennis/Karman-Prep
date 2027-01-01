"use client";
// Asks for faces ahead of the styles, so a screen's first words are drawn in them. Only for faces the first screen shows:
// each is 23 to 42 KB before the first word (lib/perf/web-fonts.test.ts keeps the list).
//
// A component of the browser's side on purpose: asked for in a server component, Next passes the wish on only after the
// whole page, and the home page's faces started 0.2 s later (measured 2027-01-01).
import { preload } from "react-dom";

// the same addresses as in app/web-fonts.css, or a face would be fetched twice
const FILES = {
  hanken: new URL("../../app/fonts/web/hanken-grotesk-latin-wght-normal.woff2", import.meta.url),
  youngSerif: new URL("../../app/fonts/web/young-serif-latin-400-normal.woff2", import.meta.url),
  fraunces: new URL("../../app/fonts/web/fraunces-latin-600-italic.woff2", import.meta.url),
  heading: new URL("../../app/fonts/web/nunito-latin-wght-normal.woff2", import.meta.url),
};

export function EarlyFaces({ faces }: { faces: (keyof typeof FILES)[] }) {
  for (const face of faces)
    preload(FILES[face].href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return null;
}
