/* The order of the days: two places that look alike never follow each other (founder, 2026-12-24: "keep it diverse"). */
import { describe, expect, it } from "vitest";
import { PLACE_NAMES, placeOf } from "./today";

type Name = (typeof PLACE_NAMES)[number];

/** What the eye meets first in each place. A new place needs a line here. */
const LOOKS: Record<Name, string[]> = {
  baobabs: ["grass"],
  "blossom-volcano": ["mountains", "water", "flowers"],
  "blue-crater": ["mountains", "water"],
  "bluebell-wood": ["wood", "flowers"],
  "blue-mesa": ["desert", "canyon"],
  "arctic-bay": ["mountains", "snow"],
  "autumn-brook": ["wood"],
  "autumn-wood": ["wood"],
  "blue-iceberg": ["sea", "snow"],
  "blue-ridges": ["mountains"],
  cenote: ["pool", "cave"],
  clouds: ["mountains", "snow"],
  "coral-atoll": ["islands", "sea"],
  "crater-lake": ["water"],
  "desert-bloom": ["desert", "flowers"],
  "dawn-jetty": ["water", "wood"],
  "dragon-trees": ["grass", "wood", "canyon"],
  dunes: ["desert"],
  fjord: ["mountains", "water"],
  "flower-meadow": ["mountains", "grass", "flowers"],
  forest: ["wood"],
  "forest-stream": ["wood", "water"],
  "frost-meadow": ["snow", "grass"],
  "frozen-lake": ["mountains", "snow"],
  "glacier-lagoon": ["mountains", "snow"],
  "glow-lagoon": ["sea"],
  "golden-steppe": ["mountains", "grass"],
  "granite-dome": ["mountains"],
  "great-canyon": ["canyon", "red rock"],
  "green-hills": ["grass"],
  highlands: ["mountains"],
  "island-lake": ["water"],
  "jade-islands": ["islands", "sea"],
  jungle: ["wood"],
  "jungle-river": ["wood", "water"],
  lake: ["mountains", "water"],
  "lavender-rows": ["flowers"],
  "lily-bridge": ["water", "flowers", "wood"],
  "lone-volcano": ["mountains"],
  "meadow-tarn": ["mountains", "water"],
  "pale-towers": ["mountains"],
  "red-arches": ["red rock"],
  "red-buttes": ["red rock"],
  "red-tundra": ["grass", "water"],
  "red-delta": ["islands", "water"],
  redwoods: ["wood"],
  "reed-pond": ["water"],
  "rice-terraces": ["mountains", "water"],
  river: ["canyon", "water"],
  "river-bend": ["canyon", "red rock"],
  "ocean-swell": ["sea"],
  "olive-grove": ["wood", "red rock"],
  "palm-beach": ["sea"],
  "palm-oasis": ["desert", "water"],
  "pink-lake": ["pink", "water"],
  poppies: ["flowers", "grass"],
  "rock-islands": ["islands", "sea"],
  "salt-flat": ["desert", "water"],
  "black-sand": ["mountains", "water"],
  "saguaro-bloom": ["desert", "flowers"],
  savanna: ["grass"],
  "sea-stacks": ["sea"],
  "sharp-peak": ["mountains", "snow"],
  "snow-village": ["snow", "wood"],
  snowfield: ["mountains", "snow"],
  "waterfall-pool": ["water", "wood"],
  "sunflower-field": ["flowers"],
  "tea-hills": ["mountains", "grass"],
  "tulip-fields": ["flowers"],
  "wheat-waves": ["grass"],
  "white-beach": ["islands", "sea"],
  "white-sands": ["desert"],
  "winter-valley": ["mountains", "snow"],
  "zion-valley": ["canyon", "red rock"],
};

describe("the place of the day", () => {
  it.each(PLACE_NAMES.map((name, i) => [name, PLACE_NAMES[(i + 1) % PLACE_NAMES.length]] as const))(
    "%s, and the day after %s: nothing alike",
    (today, tomorrow) => {
      expect(LOOKS[today].filter((look) => LOOKS[tomorrow].includes(look))).toEqual([]);
    }
  );

  it("shows every place once before any comes again", () => {
    const days = PLACE_NAMES.map((_, i) => placeOf(new Date(2026, 11, 31 + i, 12)));
    expect(days).toEqual(PLACE_NAMES.map((_, i) => i));
  });
});
