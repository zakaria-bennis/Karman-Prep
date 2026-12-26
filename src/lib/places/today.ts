/*
 * The place of the day: every portal and quiz opens on the same one from morning to night, by day and by night,
 * and on a new one tomorrow (founder, 2026-12-24: "the image changes every day"). It follows the calendar, so a
 * phone and a laptop agree. Apart from places.ts, so the script that sets it before the page paints
 * (lib/themes/portal-mode.ts) carries none of the places' code.
 */

/** Set on the page's root before it paints: which place today is, from 0. */
export const PLACE_ATTR = "data-kp-place";
/** The places, one a day in this order, from FIRST_DAY; after the last one the first comes again. A name is a folder
 *  in public/places, and its scene is in lib/places/<name>. Neighbours look nothing alike, since a student
 *  meets them on following days: today.test.ts holds what each one is and says when two are too close. From launch
 *  on, add a new place at the end, so that no day already planned changes; until then it may go anywhere. */
export const PLACE_NAMES = [
  "winter-valley",
  "rock-islands",
  "red-arches",
  "pink-lake",
  "blue-iceberg",
  "sunflower-field",
  "jade-islands",
  "desert-bloom",
  "ocean-swell",
  "jungle",
  "rice-terraces",
  "lavender-rows",
  "red-delta",
  "snow-village",
  "blue-crater",
  "dunes",
  "palm-beach",
  "red-buttes",
  "lake",
  "autumn-wood",
  "golden-steppe",
  "great-canyon",
  "glacier-lagoon",
  "baobabs",
  "lone-volcano",
  "glow-lagoon",
  "tea-hills",
  "zion-valley",
  "flower-meadow",
  "jungle-river",
  "clouds",
  "island-lake",
  "green-hills",
  "black-sand",
  "bluebell-wood",
  "chalk-desert",
  "fjord",
  "white-beach",
  "dragon-trees",
  "granite-dome",
  "red-tundra",
  "saguaro-bloom",
  "reed-pond",
  "blue-ridges",
  "coral-atoll",
  "meadow-tarn",
  "forest",
  "river",
  "wheat-waves",
  "arctic-bay",
  "autumn-brook",
  "frozen-lake",
  "olive-grove",
  "white-sands",
  "blossom-volcano",
  "redwoods",
  "salt-flat",
  "poppies",
  "crater-lake",
  "river-bend",
  "lily-bridge",
  "savanna",
  "snowfield",
  "waterfall-pool",
  "sharp-peak",
  "sea-stacks",
  "forest-stream",
  "highlands",
  "frost-meadow",
  "dawn-jetty",
  "pale-towers",
  "cenote",
  "tulip-fields",
  "palm-oasis",
] as const;
/** Where the page's root says each still picture is, for components/portal/places.css. */
export const STILLS = ["day", "night", "day-phone", "night-phone"] as const;

/** The day the first place is shown: December 31, 2026, in days since 1970. */
const FIRST_DAY = 20818;
/** A new day starts at four in the morning, on the student's own clock: nobody working late sees it change. */
const NEW_DAY_HOUR = 4;

/** Which place a moment belongs to, written out for the script in the page's head: `t` is a Date. */
export const PLACE_OF = `((Math.floor((t-t.getTimezoneOffset()*6e4-${NEW_DAY_HOUR}*36e5)/864e5)-${FIRST_DAY})%${PLACE_NAMES.length}+${PLACE_NAMES.length})%${PLACE_NAMES.length}`;

/** The same for the page's own code. */
export function placeOf(t: Date): number {
  const day = Math.floor(
    (t.getTime() - t.getTimezoneOffset() * 60_000 - NEW_DAY_HOUR * 3_600_000) / 86_400_000
  );
  const n = PLACE_NAMES.length;
  return (((day - FIRST_DAY) % n) + n) % n;
}

/** Tells the page which place it shows, and where its still pictures are. */
export function setPlace(at: number) {
  const root = document.documentElement;
  root.setAttribute(PLACE_ATTR, String(at));
  for (const still of STILLS)
    root.style.setProperty(
      `--still-${still}`,
      `url(/places/${PLACE_NAMES[at]}/still-${still}.webp)`
    );
}
