// The new portal background options (founder, 2026-12-10: he never liked any portal background so
// far; real photographs first, drawn in code second, no AI images and no space look). Each option
// has a picture for light mode and one for dark. The photographs are the public-domain ones already
// in public/scenes (sources and licences in public/scenes/README.md), shown plain, not painted.
import { z } from "zod";

export const OPTION_IDS = ["a", "b", "c"] as const;
export type OptionId = (typeof OPTION_IDS)[number];

export interface PhotoOption {
  kind: "photo";
  name: string;
  /** One plain line for the founder. */
  line: string;
  day: string;
  /** A real photograph taken at night, for dark mode. */
  night: string;
  /** Where to keep the eye when a narrow screen crops the photograph (CSS object-position). */
  focus: { day: string; night: string };
}

export interface DrawnOption {
  kind: "drawn";
  name: string;
  line: string;
}

export const OPTIONS: Record<OptionId, PhotoOption | DrawnOption> = {
  a: {
    kind: "photo",
    name: "Yosemite Valley",
    line: "A real photo of Yosemite Valley: granite cliffs and the river in soft evening light; at night, the same valley's cliff under the stars.",
    day: "/scenes/river-sunset.jpg",
    night: "/scenes/mountains-night.jpg",
    focus: { day: "38% 50%", night: "62% 50%" },
  },
  b: {
    kind: "photo",
    name: "Alpine meadow",
    line: "A real photo of an Alpine meadow in the Dolomites: green grass, a wooden hut and rock peaks; at night, a log cabin with a lit window under a moonlit sky.",
    day: "/scenes/mountains-sunrise.jpg",
    night: "/scenes/cottage-night.jpg",
    focus: { day: "40% 50%", night: "50% 50%" },
  },
  c: {
    kind: "drawn",
    name: "Drawn valleys",
    line: "Drawn in code: clean, flat layers of hills fading into haze, with a lake; at night, deep blue hills under a moon.",
  },
};

/** The page's switches, read from the address so every view can be linked and photographed. */
export const Switches = z.object({
  o: z.enum(OPTION_IDS).catch("a"),
  mode: z.enum(["light", "dark"]).catch("dark"),
  photo: z.enum(["soft", "sharp"]).catch("soft"),
  motion: z.enum(["still", "drift"]).catch("still"),
  night: z.enum(["real", "darkened"]).catch("real"),
  panel: z.enum(["1", "0"]).catch("1"),
});
export type SwitchValues = z.infer<typeof Switches>;
