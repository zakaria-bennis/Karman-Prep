/** Set on the page's root before it paints: which place this visit is in, from 0 (portal-mode.ts). Apart from
 *  places.ts, so the script that sets it carries none of the places' code. */
export const VISIT_ATTR = "data-kp-visit";
/** The places, in the order visits go through them. A name is a folder in public/places, and its scene is in
 *  lib/places/<name>. Neighbours here should look nothing alike: a student meets them on following days. */
export const PLACE_NAMES = [
  "clouds",
  "lake",
  "dunes",
  "river",
  "flower-meadow",
  "lone-volcano",
  "coast",
  "frozen-lake",
  "canyon-pool",
  "green-hills",
  "river-bend",
  "fjord",
  "red-arches",
  "sharp-peak",
  "reed-pond",
  "snowfield",
  "savanna",
  "forest",
  "white-sands",
  "crater-lake",
  "desert-bloom",
  "glacier-lagoon",
  "zion-valley",
  "sea-stacks",
  "forest-stream",
  "pale-towers",
  "great-canyon",
  "white-beach",
  "meadow-tarn",
  "blue-ridges",
  "red-buttes",
  "waterfall-pool",
  "winter-valley",
  "autumn-brook",
  "redwoods",
  "frost-meadow",
  "granite-dome",
  "glow-lagoon",
  "golden-steppe",
  "arctic-bay",
  "highlands",
  "island-lake",
] as const;
export const PLACE_COUNT = PLACE_NAMES.length;
/** Where the page's root says each still picture is, for components/portal/places.css. */
export const STILLS = ["day", "night", "day-phone", "night-phone"] as const;
