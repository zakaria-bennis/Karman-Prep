"use client";
// The background options for the quiz, shown to the founder before one is built (2026-12-18: the
// quiz's landscape showed a bright sky in dark mode and washed out its white words). Dev only; the
// one he picks replaces the quiz's world for real and this file goes.
//   now      the quiz as it is: the live landscape, whose dark sky opens at sunset and takes minutes
//            to reach night
//   settled  the same landscape, held at full night in dark mode and full day in light mode
//   film     a still from the site's filmed descent: space in dark mode, the upper air in light mode
//   wash     no picture: a calm sky drawn in code, deep night with faint stars, or high blue air
import { useEffect } from "react";
import type { BgOption } from "./bg-options";

// faint stars: small dots on tiles of different sizes, so no pattern repeats where the eye can see it
const STARS = [
  "radial-gradient(1px 1px at 23px 41px, rgb(255 255 255 / 0.7), transparent) 0 0 / 233px 251px",
  "radial-gradient(1px 1px at 117px 89px, rgb(255 255 255 / 0.5), transparent) 0 0 / 311px 197px",
  "radial-gradient(1.5px 1.5px at 61px 173px, rgb(255 255 255 / 0.6), transparent) 0 0 / 419px 367px",
  "radial-gradient(1px 1px at 191px 23px, rgb(220 230 255 / 0.55), transparent) 0 0 / 271px 331px",
  "radial-gradient(1px 1px at 151px 211px, rgb(255 255 255 / 0.4), transparent) 0 0 / 173px 281px",
].join(",");

const CSS = `
:root[data-dev-bg="film"] .kp-backdrop canvas,
:root[data-dev-bg="wash"] .kp-backdrop canvas { display: none !important; }
:root[data-dev-bg="film"][data-kp-mode="dark"] .kp-backdrop {
  background: #000 url(/footage/dark-desktop/0001.webp) center bottom / cover no-repeat !important;
}
:root[data-dev-bg="film"][data-kp-mode="light"] .kp-backdrop {
  background: #cfe0ee url(/footage/light-desktop/0012.webp) center / cover no-repeat !important;
}
@media (orientation: portrait) and (max-width: 700px) {
  :root[data-dev-bg="film"][data-kp-mode="dark"] .kp-backdrop {
    background-image: url(/footage/dark-phone/0001.webp) !important;
  }
  :root[data-dev-bg="film"][data-kp-mode="light"] .kp-backdrop {
    background-image: url(/footage/light-phone/0012.webp) !important;
  }
}
:root[data-dev-bg="wash"][data-kp-mode="dark"] .kp-backdrop {
  background:
    ${STARS},
    radial-gradient(120% 60% at 50% 115%, rgb(70 92 170 / 0.45), transparent 70%),
    linear-gradient(#04050c, #0a0f24 60%, #121a3a) !important;
}
:root[data-dev-bg="wash"][data-kp-mode="light"] .kp-backdrop {
  background:
    radial-gradient(120% 50% at 50% 110%, rgb(255 244 230 / 0.7), transparent 70%),
    linear-gradient(#3f74b8, #79a6d8 40%, #b9d3ec 75%, #e6eef6) !important;
}
`;

export function BackgroundOption({ option }: { option: BgOption }) {
  useEffect(() => {
    const root = document.documentElement;
    if (option === "now") return;
    if (option === "settled") root.setAttribute("data-kp-settled", "");
    else root.setAttribute("data-dev-bg", option);
    return () => {
      root.removeAttribute("data-kp-settled");
      root.removeAttribute("data-dev-bg");
    };
  }, [option]);
  return option === "film" || option === "wash" ? <style>{CSS}</style> : null;
}
