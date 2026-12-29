// The frozen lake both halves of this scene stand on: the site's own place (public/places/frozen-lake).
import { groundShader, loadGround, skyTopOf, viewOf, type Ground, type View } from "../ground";
import type { Stage } from "../stage";

export type { View } from "../ground";

const GROUND: Ground = {
  id: "northern-lights",
  shape: 2560 / 656,
  shore: 0.183,
  middle: 0.54,
  // the mountains stand lower than in the picture; the sky keeps its true angles, so the rainbow stays a circle
  lower: 0.64,
  under: 0.2,
};

export const viewFor = (shape: number) => viewOf(GROUND, shape);
export const skyTop = (view: View) => skyTopOf(GROUND, view);
export const plate = (stage: Stage, light: "night" | "day") => loadGround(stage, GROUND, light);

export const LAKE = `${groundShader(GROUND)}
/* clear ice is dark, snow on it is pale */
float clearIce(vec2 at, vec3 c){ return smoothstep(SHORE, SHORE - 0.004, at.y) * smoothstep(0.62, 0.36, dot(c, vec3(0.3, 0.59, 0.11))); }
`;
