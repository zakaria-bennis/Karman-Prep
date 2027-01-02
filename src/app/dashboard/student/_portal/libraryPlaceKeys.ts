/** What the Library writes in the address (libraryPlace.ts). A file of its own, because the loading frame reads it
 *  before anything else has come: with libraryPlace.ts came every skill's name, 14 KB on the first load. */
export const PLACE_KEYS = ["subject", "view", "domain", "skill"] as const;
