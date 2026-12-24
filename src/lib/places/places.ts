/*
 * The places behind the portals and the quizzes (founder, 2026-12-23: our own, made from real scans, in place of
 * filmed clips). A day belongs to one of them, so a 2.5 hour exam never sees a change, and the next day to the next.
 * Their order is in today.ts, and each one's files are in public/places/<name>.
 */
import type { LoadPlace } from "./kit";
import { PLACE_NAMES } from "./today";

const SCENES: Record<(typeof PLACE_NAMES)[number], () => Promise<{ load: LoadPlace }>> = {
  clouds: () => import("./clouds/scene"),
  river: () => import("./river/scene"),
  forest: () => import("./forest/scene"),
  "frozen-lake": () => import("./frozen-lake/scene"),
  "lone-volcano": () => import("./lone-volcano/scene"),
  "pale-towers": () => import("./pale-towers/scene"),
  "reed-pond": () => import("./reed-pond/scene"),
  snowfield: () => import("./snowfield/scene"),
  "autumn-wood": () => import("./autumn-wood/scene"),
  "jade-islands": () => import("./jade-islands/scene"),
  jungle: () => import("./jungle/scene"),
  "jungle-river": () => import("./jungle-river/scene"),
  "blue-iceberg": () => import("./blue-iceberg/scene"),
  "coral-atoll": () => import("./coral-atoll/scene"),
  "crater-lake": () => import("./crater-lake/scene"),
  dunes: () => import("./dunes/scene"),
  "white-sands": () => import("./white-sands/scene"),
  "ocean-swell": () => import("./ocean-swell/scene"),
  "pink-lake": () => import("./pink-lake/scene"),
  "sunflower-field": () => import("./sunflower-field/scene"),
  "rock-islands": () => import("./rock-islands/scene"),
  "green-hills": () => import("./green-hills/scene"),
  coast: () => import("./coast/scene"),
  "river-bend": () => import("./river-bend/scene"),
  fjord: () => import("./fjord/scene"),
  "desert-bloom": () => import("./desert-bloom/scene"),
  "glacier-lagoon": () => import("./glacier-lagoon/scene"),
  "forest-stream": () => import("./forest-stream/scene"),
  "red-arches": () => import("./red-arches/scene"),
  "flower-meadow": () => import("./flower-meadow/scene"),
  lake: () => import("./lake/scene"),
  "great-canyon": () => import("./great-canyon/scene"),
  redwoods: () => import("./redwoods/scene"),
  "red-buttes": () => import("./red-buttes/scene"),
  "frost-meadow": () => import("./frost-meadow/scene"),
  "glow-lagoon": () => import("./glow-lagoon/scene"),
  highlands: () => import("./highlands/scene"),
  "island-lake": () => import("./island-lake/scene"),
  "zion-valley": () => import("./zion-valley/scene"),
  "blue-ridges": () => import("./blue-ridges/scene"),
  "granite-dome": () => import("./granite-dome/scene"),
  "winter-valley": () => import("./winter-valley/scene"),
  "arctic-bay": () => import("./arctic-bay/scene"),
  "waterfall-pool": () => import("./waterfall-pool/scene"),
  cenote: () => import("./cenote/scene"),
  "sharp-peak": () => import("./sharp-peak/scene"),
  "meadow-tarn": () => import("./meadow-tarn/scene"),
  "autumn-brook": () => import("./autumn-brook/scene"),
  "sea-stacks": () => import("./sea-stacks/scene"),
  "white-beach": () => import("./white-beach/scene"),
  savanna: () => import("./savanna/scene"),
  "golden-steppe": () => import("./golden-steppe/scene"),
};

export const PLACES = PLACE_NAMES.map((name) => ({ name, load: SCENES[name] }));
