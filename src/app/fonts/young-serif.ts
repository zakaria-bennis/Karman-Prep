// Young Serif, the face of the website's headlines and of the plan cards in the portal. Its own digits hang below the
// line and differ in height (3, 4 and 9 dropped, 0 and 1 small). The founder wants plain, level ones (2026-12-22), so
// our copy of the file has the face's level digits as its default; nothing has to ask for them in CSS.
//
// Not through next/font: that either never asks for a face early, or asks for it on every page that shares a style
// file with it, which was every portal, quiz and exam screen (speed round, 2027-01-01). Here it has one address, and
// only a page that opens with it asks for it early (askYoungSerif, called by SitePage).
import { preload } from "react-dom";
import css from "./young-serif.module.css";
import file from "./web/young-serif-latin-400-normal.woff2";

export const youngSerif = {
  variable: css.face,
  style: { fontFamily: '"youngSerif", "youngSerif Fallback"', fontStyle: "normal" },
};

/** Call while drawing a page whose first words are in it: the browser fetches it with the page. */
export function askYoungSerif() {
  preload(file, { as: "font", type: "font/woff2", crossOrigin: "" });
}
