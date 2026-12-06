// The five directions of the background and palette round (founder, 2026-12-05: "The background looks
// absolutely ugly ... we should also have a round of deciding how to approach our color palette").
// Each has its own palette, for dark mode (the default) and light mode. The 60/30/10 split leaves the
// background out, as the founder asked on 2026-11-25: 60 is the surfaces (glass, cards, bars), 30 the
// words and lines, 10 the accent (the main button and a few marks). Dev only (/dev/backdrops).

export type Kind = "live" | "ink" | "earth" | "clouds" | "wash" | "window";

export interface Palette {
  /** the backdrop's own base colour, under everything (not part of the split) */
  ground: string;
  /** 60: surfaces. `glass` is drawn over the background with a frost. */
  glass: string;
  card: string;
  /** 30: words */
  text: string;
  muted: string;
  line: string;
  /** 10: the accent, and the colour of words on it */
  accent: string;
  onAccent: string;
}

export interface Direction {
  kind: Kind;
  letter: string;
  name: string;
  idea: string;
  dark: Palette;
  light: Palette;
  /** what a stranger remembers as Karman after ten seconds */
  remember: string;
  moves: boolean;
}

export const DIRECTIONS: Direction[] = [
  {
    kind: "ink",
    letter: "A",
    name: "Ink",
    idea: "No world at all. One deep blue-black, paper grain, our serif and one gold.",
    moves: false,
    remember: "A dark navy page with big cream serif words and one gold button.",
    dark: {
      ground: "#0b1222",
      glass: "rgb(22 30 52 / 0.92)",
      card: "#161e34",
      text: "#f2ebdd",
      muted: "#b2b8c9",
      line: "rgb(242 235 221 / 0.14)",
      accent: "#e7cf9a",
      onAccent: "#1a1a22",
    },
    light: {
      ground: "#f5f0e6",
      glass: "rgb(255 253 248 / 0.94)",
      card: "#fffdf8",
      text: "#161b2b",
      muted: "#555b6e",
      line: "rgb(22 27 43 / 0.12)",
      accent: "#2449b8",
      onAccent: "#fffdf8",
    },
  },
  {
    kind: "earth",
    letter: "B",
    name: "Earthlight",
    idea: "A real NASA photograph from the Space Station: night side of Earth and the thin blue line of air, the Kármán line our name comes from. It drifts by about 3% in a minute.",
    moves: true,
    remember:
      "The thin blue line of the atmosphere over a dark Earth: Karman is the edge of space.",
    dark: {
      ground: "#020409",
      glass: "rgb(8 13 26 / 0.58)",
      card: "rgb(12 18 34 / 0.82)",
      text: "#eef3fa",
      muted: "#a9b6c9",
      line: "rgb(238 243 250 / 0.14)",
      accent: "#8cc4ff",
      onAccent: "#07111f",
    },
    light: {
      ground: "#eaf0f7",
      glass: "rgb(255 255 255 / 0.72)",
      card: "#ffffff",
      text: "#0e1a2e",
      muted: "#4b586c",
      line: "rgb(14 26 46 / 0.12)",
      accent: "#1f5fd1",
      onAccent: "#ffffff",
    },
  },
  {
    kind: "clouds",
    letter: "C",
    name: "Dusk sky",
    idea: "A living background with everything game-like taken out: no ground, trees, water or stars, no flying camera. Only sky and real-looking clouds, lit from below by a sun just set (a blue morning sky in light mode), drifting slowly.",
    moves: true,
    remember: "A quiet sky with rose-lit clouds that slowly drift: Karman is calm, open air.",
    dark: {
      ground: "#070a16",
      glass: "rgb(10 14 30 / 0.52)",
      card: "rgb(14 18 36 / 0.8)",
      text: "#f4f1ea",
      muted: "#b9c0d3",
      line: "rgb(244 241 234 / 0.14)",
      accent: "#e7cf9a",
      onAccent: "#1a1a22",
    },
    light: {
      ground: "#e6edf6",
      glass: "rgb(255 255 255 / 0.6)",
      card: "#ffffff",
      text: "#18213a",
      muted: "#4d5770",
      line: "rgb(24 33 58 / 0.12)",
      accent: "#2449b8",
      onAccent: "#ffffff",
    },
  },
  {
    kind: "wash",
    letter: "D",
    name: "Watercolor",
    idea: "Hand-painted, drawn in code: a valley at dusk built up from thin watercolor washes on grainy paper, with two clouds drifting. The Ghibli feeling, still.",
    moves: true,
    remember: "A painted indigo valley at dusk with paper grain: Karman feels hand-made and calm.",
    dark: {
      ground: "#1b2550",
      glass: "rgb(20 22 44 / 0.62)",
      card: "rgb(24 24 46 / 0.86)",
      text: "#f6efe2",
      muted: "#cbc2d6",
      line: "rgb(246 239 226 / 0.16)",
      accent: "#f0d49b",
      onAccent: "#221d2e",
    },
    light: {
      ground: "#f6f0e4",
      glass: "rgb(250 244 232 / 0.78)",
      card: "#fbf6ec",
      text: "#2a2433",
      muted: "#5e566a",
      line: "rgb(42 36 51 / 0.14)",
      accent: "#33408f",
      onAccent: "#fbf6ec",
    },
  },
  {
    kind: "window",
    letter: "E",
    name: "Window light",
    idea: "Light through a window onto a wall, with leaf shadows moving a little in the wind: moonlight at night, low sun by day. A quiet room to study in.",
    moves: true,
    remember:
      "Soft leaf shadows on a wall, like studying by a window: Karman is a calm place to work.",
    dark: {
      ground: "#0d111b",
      glass: "rgb(16 20 32 / 0.6)",
      card: "rgb(20 25 38 / 0.86)",
      text: "#efeae0",
      muted: "#b4b9c6",
      line: "rgb(239 234 224 / 0.14)",
      accent: "#e8c98a",
      onAccent: "#1b1a20",
    },
    light: {
      ground: "#efe6d6",
      glass: "rgb(255 251 244 / 0.66)",
      card: "#fffbf4",
      text: "#2b2520",
      muted: "#5f564d",
      line: "rgb(43 37 32 / 0.12)",
      accent: "#4f6b3a",
      onAccent: "#fffbf4",
    },
  },
];

export const byKind = (k: string) => DIRECTIONS.find((d) => d.kind === k);
