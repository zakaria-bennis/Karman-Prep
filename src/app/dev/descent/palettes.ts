// The colours of the descent: one set per mode (dark = blue hour, light = golden hour) and time of day
// (sunrise = the sun low on the left, cooler and pinker; sunset = low on the right, warmer). Dev only.

export type Mode = "dark" | "light";
export type Time = "sunrise" | "sunset";

export interface Sky {
  /** where the low sun sits across the screen, 0 = left edge, 1 = right edge */
  sunX: number;
  /** the black of space, a little lifted near the Earth */
  space: [string, string];
  /** the thin line of air along the Earth's edge */
  limb: string;
  /** the Earth from orbit: ground, cloud, lit cloud */
  earth: [string, string, string];
  /** the high sky: top, horizon */
  high: [string, string];
  /** the low sky: top, middle, the band along the horizon, the sun's glow */
  low: [string, string, string, string];
  cloudLit: string;
  cloudShade: string;
  cloudBase: string;
  /** the inside of the cloud */
  fog: string;
  /** five ridges, far to near */
  ridges: [string, string, string, string, string];
  sunFace: string;
  /** the low sun's own light where it catches an edge: ridge crests, cloud bellies, the far river */
  rim: string;
  floorHaze: string;
  meadow: string;
  forest: string;
  river: string;
  mist: string;
  glint: string;
  shadow: string;
}

const DARK: Sky = {
  sunX: 0.2,
  space: ["#02040a", "#070c1a"],
  limb: "#5d8de0",
  earth: ["#0a1222", "#25334d", "#3c4b69"],
  high: ["#060c1e", "#16244a"],
  // first light: deep blue overhead, a rose band, and the sun's gold right at the horizon
  low: ["#0c1533", "#26325f", "#9a6274", "#eaa877"],
  cloudLit: "#46557e",
  cloudShade: "#243056",
  cloudBase: "#3a3b62",
  fog: "#26314f",
  // far ridges pale with haze, near ones dark: the steps of depth a real valley at dawn has
  ridges: ["#5b5f8e", "#434a79", "#2e365f", "#1d2544", "#10172b"],
  sunFace: "#7a6c95",
  rim: "#f3b886",
  floorHaze: "rgba(78, 86, 132, 0.6)",
  meadow: "#1e2b42",
  forest: "#0f1825",
  river: "#8191c8",
  mist: "#8f97c4",
  glint: "#ffe3b6",
  shadow: "rgba(4, 8, 20, 0.5)",
};

const LIGHT: Sky = {
  sunX: 0.2,
  space: ["#7b9fd4", "#d3e0f1"],
  limb: "#a9c8f0",
  earth: ["#93abc2", "#ffffff", "#fff4e6"],
  high: ["#c6d6ee", "#e9eff7"],
  low: ["#bfd1ea", "#dfe6ef", "#f4dccb", "#fff2dc"],
  cloudLit: "#fffaf5",
  cloudShade: "#dde3ec",
  cloudBase: "#e9d3cc",
  fog: "#eef1f5",
  ridges: ["#cad4dd", "#b9c5ce", "#a6b5bc", "#93a5a8", "#7d9294"],
  sunFace: "#f4dbc6",
  rim: "#fff1dc",
  floorHaze: "rgba(236, 230, 220, 0.55)",
  meadow: "#b3c09a",
  forest: "#8b9e80",
  river: "#eef4fa",
  mist: "#ffffff",
  glint: "#fffbf2",
  shadow: "rgba(60, 70, 80, 0.16)",
};

/** Sunset: the sun on the right, the light warmer, less pink. */
function sunset(s: Sky, dark: boolean): Sky {
  return {
    ...s,
    sunX: 0.8,
    low: dark
      ? ["#0e1632", "#28305a", "#a2606a", "#f0a468"]
      : ["#c5d2e6", "#e6e4e2", "#f5d3ad", "#fff0d4"],
    cloudBase: dark ? "#3a3a5c" : "#efcfb2",
    sunFace: dark ? "#806a8a" : "#f3d2a4",
    rim: dark ? "#f6ad74" : "#ffeccc",
    glint: dark ? "#e8cfa4" : "#fff6e2",
  };
}

export function skyFor(mode: Mode, time: Time): Sky {
  const base = mode === "dark" ? DARK : LIGHT;
  return time === "sunset" ? sunset(base, mode === "dark") : base;
}
