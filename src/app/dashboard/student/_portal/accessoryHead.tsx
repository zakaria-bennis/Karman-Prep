// The forty things worn on the head. Each is drawn round the crown of the head: (0, 0) is where the
// head's top meets it, up is negative, and nothing reaches more than 46 up or 44 to either side. A
// `solidHat` is a solid on the head instead (components/portal/animals/brims.ts).
import {
  CREAM,
  GOLD,
  GOLD_D,
  INK,
  STAR,
  c,
  e,
  head,
  l,
  p,
  solidHat,
  type Kind,
} from "./accessoryKit";

export const HEAD: Kind[] = [
  head(
    "Party hat",
    <>
      {p("M-16 2L0 -44L0 2Z", "#e0564a")}
      {p("M16 2L0 -44L0 2Z", "#b03a30")}
      {p("M-12 -10L0 -14L12 -10L14 -3L0 -7L-14 -3Z", CREAM)}
      {c(0, -45, 5, CREAM)}
    </>
  ),
  head(
    "Crown",
    <>
      {p("M-22 4L-22 -20L-11 -8L0 -26L0 4Z", GOLD)}
      {p("M22 4L22 -20L11 -8L0 -26L0 4Z", GOLD_D)}
      {p("M-22 4H22V-1H-22Z", INK, { fillOpacity: 0.22 })}
      {p("M-3 -6L0 -11L3 -6L0 -1Z", "#e0564a")}
    </>
  ),
  head(
    "Beanie",
    <>
      {p("M-24 4C-24 -30 24 -30 24 4Z", "#3fb7b3")}
      {p("M0 -21.500C16 -21.500 24 -12 24 4H0Z", "#1f8a88")}
      {p("M-26 -2H26V7H-26Z", "#1f8a88")}
      {l("M-18 -2V7M-9 -2V7M0 -2V7M9 -2V7M18 -2V7", "#3fb7b3")}
      {c(0, -25, 6.5, CREAM)}
    </>
  ),
  solidHat("Top hat"),
  head(
    "Ball cap",
    <>
      {p("M-22 4C-22 -24 22 -24 22 4Z", "#e0564a")}
      {p("M0 -17C14 -17 22 -8 22 4H0Z", "#b03a30")}
      {p("M2 2C20 0 40 4 44 11L2 9Z", "#b03a30")}
      {c(0, -17.5, 2.6, CREAM)}
    </>
  ),
  head(
    "Wizard hat",
    <>
      {p("M-20 2L6 -46L0 2Z", "#9a7fe0")}
      {p("M20 2L6 -46L0 2Z", "#6f55b8")}
      {e(0, 2, 29, 6, "#6f55b8")}
      {e(-6, 1, 19, 3, "#9a7fe0")}
      {p(STAR, "#ffe28a", { transform: "translate(2 -17) scale(0.8)" })}
    </>
  ),
  head(
    "Graduation cap",
    <>
      {p("M-16 -8V4H16V-8L0 -2Z", "#24202a")}
      {p("M-32 -12L0 -24L32 -12L0 0Z", "#3b3442")}
      {p("M0 -24L32 -12L0 0Z", "#24202a")}
      {l("M0 -12L24 -9V4", GOLD, 1.8)}
      {p("M21 4H27V11H21Z", GOLD)}
    </>
  ),
  solidHat("Cowboy hat"),
  head(
    "Star band",
    <>
      {l("M-27 8C-20 -8 20 -8 27 8", "#6f55b8", 5)}
      {p(STAR, GOLD, { transform: "translate(0 -6) scale(1.5)", stroke: GOLD_D, strokeWidth: 0.8 })}
    </>
  ),
  head(
    "Halo",
    <>
      {e(0, -16, 18, 5.5, "none", { stroke: "#fff3b8", strokeWidth: 6, strokeOpacity: 0.6 })}
      {e(0, -16, 18, 5.5, "none", { stroke: GOLD, strokeWidth: 3 })}
    </>
  ),
  head(
    "Chef hat",
    <>
      {c(-12, -22, 11, "#ffffff")}
      {c(12, -22, 11, "#f1ede4")}
      {c(0, -28, 12, "#ffffff")}
      {p("M-16 -16H16V2H-16Z", "#ffffff")}
      {p("M0 -16H16V2H0Z", "#f1ede4")}
      {l("M-16 -4H16", "#d9d2c4", 1.5)}
    </>
  ),
  head(
    "Pirate hat",
    <>
      {p("M-34 4C-24 -26 24 -26 34 4C14 -4 -14 -4 -34 4Z", "#24202a")}
      {l("M-30 2C-12 -5 12 -5 30 2", GOLD, 1.8)}
      {c(0, -12, 4.5, CREAM)}
      {l("M-6 -5L6 -1M6 -5L-6 -1", CREAM, 2)}
    </>
  ),
  head(
    "Viking helmet",
    <>
      {p("M-22 4C-22 -24 22 -24 22 4Z", "#9aa1a8")}
      {p("M0 -17C14 -17 22 -8 22 4H0Z", "#737a82")}
      {p("M-24 0H24V6H-24Z", "#c98a0a")}
      {p("M-20 -8C-34 -10 -40 -24 -36 -34C-30 -24 -24 -18 -16 -16Z", CREAM)}
      {p("M20 -8C34 -10 40 -24 36 -34C30 -24 24 -18 16 -16Z", "#e6dcc8")}
    </>
  ),
  solidHat("Sombrero"),
  head(
    "Beret",
    <>
      {p("M-26 2C-30 -18 10 -30 26 -12C30 -4 18 4 -26 2Z", "#b03a30")}
      {p("M-26 2C-10 -6 14 -6 26 -10C28 -2 16 4 -26 2Z", "#8f2c24")}
      {l("M2 -22L6 -29", "#8f2c24", 2.4)}
    </>
  ),
  head(
    "Santa hat",
    <>
      {p("M-22 2C-18 -30 10 -40 30 -22C22 -24 20 -10 22 2Z", "#d43d32")}
      {p("M-26 -2H26V7H-26Z", "#ffffff")}
      {c(32, -20, 6.5, "#ffffff")}
    </>
  ),
  solidHat("Bucket hat"),
  solidHat("Bowler hat"),
  head(
    "Fez",
    <>
      {p("M-13 2L-10 -24H10L13 2Z", "#b03a30")}
      {p("M0 -24H10L13 2H0Z", "#8f2c24")}
      {l("M0 -24L14 -18V-6", GOLD, 1.6)}
      {p("M12 -6H16V2H12Z", GOLD)}
    </>
  ),
  head(
    "Sailor cap",
    <>
      {p("M-20 -4C-22 -22 22 -22 20 -4Z", "#ffffff")}
      {p("M0 -17.500C14 -17.500 21 -12 20 -4H0Z", "#ece8df")}
      {p("M-21 -6H21V3H-21Z", "#3f5fa8")}
      {l("M-21 -1.500H21", "#ffffff", 1.2)}
    </>
  ),
  head(
    "Propeller cap",
    <>
      {p("M-22 4C-22 -24 22 -24 22 4Z", "#6aa9e8")}
      {p("M-8 -15C-3 -18 3 -18 8 -15V4H-8Z", "#f2c14e")}
      {p("M8 -15C16 -12 22 -5 22 4H8Z", "#e0564a")}
      {l("M0 -18V-26", INK, 2)}
      {e(-9, -27, 9, 3, "#e0564a")}
      {e(9, -27, 9, 3, "#3fb7b3")}
      {c(0, -27, 2.4, INK)}
    </>
  ),
  head(
    "Flower crown",
    <>
      {l("M-27 8C-20 -8 20 -8 27 8", "#5fa851", 4)}
      {c(-20, -1, 5, "#f08a6a")}
      {c(-10, -6, 5.5, "#ffd24a")}
      {c(0, -8, 6, "#e0564a")}
      {c(10, -6, 5.5, "#9a7fe0")}
      {c(20, -1, 5, "#6aa9e8")}
      {c(0, -8, 2, CREAM)}
      {c(-10, -6, 1.8, CREAM)}
      {c(10, -6, 1.8, CREAM)}
    </>
  ),
  head(
    "Tiara",
    <>
      {l("M-24 6C-18 -6 18 -6 24 6", "#c9d0d8", 3)}
      {p("M-12 -1L-6 -14L0 -3L6 -14L12 -1Z", "#e3e8ee")}
      {p("M0 -3L6 -14L12 -1Z", "#b9c1cb")}
      {p("M-2.500 -8L0 -12L2.500 -8L0 -4Z", "#6aa9e8")}
      {c(-6, -15, 2, "#e0564a")}
      {c(6, -15, 2, "#e0564a")}
    </>
  ),
  head(
    "Headphones",
    <>
      {l("M-30 22C-34 -14 34 -14 30 22", "#3b3442", 5)}
      {p("M-38 14H-27V34H-38Z", "#e0564a")}
      {p("M27 14H38V34H27Z", "#b03a30")}
    </>
  ),
  head(
    "Earmuffs",
    <>
      {l("M-30 20C-32 -12 32 -12 30 20", "#8a5a34", 3.5)}
      {c(-32, 24, 10, "#f6b8c8")}
      {c(32, 24, 10, "#e89bb0")}
      {c(-34, 21, 3.5, "#fde3ea")}
    </>
  ),
  head(
    "Bunny ears",
    <>
      {l("M-27 8C-20 -8 20 -8 27 8", "#e6dcd0", 4)}
      {p("M-14 -4C-22 -22 -18 -42 -10 -44C-4 -42 -4 -20 -6 -4Z", "#ffffff")}
      {p("M-11 -8C-16 -22 -14 -36 -10 -38C-8 -34 -8 -20 -8 -8Z", "#f6b8c8")}
      {p("M14 -4C22 -22 18 -42 10 -44C4 -42 4 -20 6 -4Z", "#f1ede4")}
      {p("M11 -8C16 -22 14 -36 10 -38C8 -34 8 -20 8 -8Z", "#e89bb0")}
    </>
  ),
  head(
    "Cat ears",
    <>
      {l("M-27 8C-20 -8 20 -8 27 8", "#3b3442", 4)}
      {p("M-24 2L-22 -22L-6 -6Z", "#3b3442")}
      {p("M-20 -2L-19 -14L-11 -6Z", "#f6b8c8")}
      {p("M24 2L22 -22L6 -6Z", "#24202a")}
      {p("M20 -2L19 -14L11 -6Z", "#e89bb0")}
    </>
  ),
  head(
    "Reindeer antlers",
    <>
      {l("M-27 8C-20 -8 20 -8 27 8", "#c0392b", 4)}
      {l("M-12 -4L-18 -26L-12 -38M-17 -20L-28 -28M12 -4L18 -26L12 -38M17 -20L28 -28", "#8a5a34", 4)}
      {c(-12, -40, 2.5, "#e0564a")}
      {c(12, -40, 2.5, "#e0564a")}
    </>
  ),
  head(
    "Unicorn horn",
    <>
      {p("M-8 2L0 -44L8 2Z", "#fff3b8")}
      {p("M0 -44L8 2H0Z", "#f2d98a")}
      {l("M-6 -6L6 -12M-5 -16L4 -21M-3 -26L3 -30", GOLD_D, 1.8)}
    </>
  ),
  head(
    "Laurel wreath",
    <>
      {l("M-26 8C-24 -8 -10 -14 0 -12M26 8C24 -8 10 -14 0 -12", "#5fa851", 2.4)}
      {e(-25, 0, 4, 7, "#7cc46a", { transform: "rotate(-20 -25 0)" })}
      {e(-19, -8, 4, 7, "#5fa851", { transform: "rotate(-50 -19 -8)" })}
      {e(-9, -13, 4, 7, "#7cc46a", { transform: "rotate(-75 -9 -13)" })}
      {e(25, 0, 4, 7, "#5fa851", { transform: "rotate(20 25 0)" })}
      {e(19, -8, 4, 7, "#7cc46a", { transform: "rotate(50 19 -8)" })}
      {e(9, -13, 4, 7, "#5fa851", { transform: "rotate(75 9 -13)" })}
    </>
  ),
  solidHat("Straw hat"),
  head(
    "Hard hat",
    <>
      {p("M-22 2C-22 -26 22 -26 22 2Z", "#f2c14e")}
      {p("M0 -19C14 -19 22 -10 22 2H0Z", "#d9a52e")}
      {p("M-4 -20H4V2H-4Z", "#ffd96b")}
      {p("M-28 2H28V8H-28Z", "#d9a52e")}
    </>
  ),
  head(
    "Sprout",
    <>
      {l("M0 4V-14", "#5fa851", 3)}
      {p("M0 -14C-6 -30 -22 -28 -24 -18C-16 -10 -6 -10 0 -14Z", "#7cc46a")}
      {p("M0 -14C6 -30 22 -28 24 -18C16 -10 6 -10 0 -14Z", "#5fa851")}
      {l("M0 -14L-16 -20M0 -14L16 -20", "#d9eeb8", 1.2)}
    </>
  ),
  head(
    "Jester hat",
    <>
      {p("M-20 4L-34 -22L-8 -10L0 -30L0 4Z", "#9a7fe0")}
      {p("M20 4L34 -22L8 -10L0 -30L0 4Z", "#f2c14e")}
      {c(-34, -23, 3.5, GOLD)}
      {c(34, -23, 3.5, GOLD)}
      {c(0, -31, 3.5, GOLD)}
      {p("M-22 0H22V6H-22Z", "#e0564a")}
    </>
  ),
  head(
    "Nightcap",
    <>
      {p("M-20 2C-18 -24 4 -36 26 -30C36 -26 38 -12 34 -4C30 -14 24 -18 20 2Z", "#6aa9e8")}
      {l("M-14 -12L16 -8M-6 -24L20 -18M12 -31L30 -22", "#ffffff", 3)}
      {p("M-24 -2H24V6H-24Z", "#ffffff")}
      {c(35, -2, 5.5, "#ffffff")}
    </>
  ),
  head(
    "Mushroom cap",
    <>
      {p("M-28 4C-30 -30 30 -30 28 4C14 -2 -14 -2 -28 4Z", "#d43d32")}
      {p("M0 -21.500C22 -21.500 30 -8 28 4C20 0 10 -1 0 -1Z", "#b03a30")}
      {c(-14, -10, 5, CREAM)}
      {c(4, -16, 4, CREAM)}
      {c(15, -6, 3.5, CREAM)}
    </>
  ),
  head(
    "Acorn cap",
    <>
      {p("M-24 4C-26 -22 26 -22 24 4Z", "#8a5a34")}
      {p("M0 -15.500C16 -15.500 25 -6 24 4H0Z", "#6f4526")}
      {l("M-18 -4L-10 -12M-8 0L4 -12M4 2L16 -10M14 4L22 -4", "#b07840", 1.5)}
      {l("M0 -16C0 -22 4 -26 8 -27", "#6f4526", 3.5)}
    </>
  ),
  head(
    "Sweatband",
    <>
      {p("M-26 6C-22 0 22 0 26 6V14C22 8 -22 8 -26 14Z", "#e0564a")}
      {l("M-25 10C-20 4 20 4 25 10", "#ffffff", 1.8)}
    </>
  ),
  head(
    "Visor",
    <>
      {l("M-26 8C-22 -6 22 -6 26 8", "#ffffff", 4)}
      {p(
        "M-24 4C-20 -4 20 -4 24 4C30 12 34 14 38 16C10 12 -10 12 -38 16C-34 14 -30 12 -24 4Z",
        "#38a47b",
        { fillOpacity: 0.85 }
      )}
    </>
  ),
  head(
    "Boppers",
    <>
      {l("M-27 8C-20 -8 20 -8 27 8", "#3fb7b3", 4)}
      {l(
        "M-12 -4C-16 -12 -8 -16 -14 -24C-18 -30 -12 -34 -14 -38M12 -4C16 -12 8 -16 14 -24C18 -30 12 -34 14 -38",
        "#9aa1a8",
        1.8
      )}
      {c(-14, -40, 5, "#e0564a")}
      {c(14, -40, 5, "#f2c14e")}
    </>
  ),
];
