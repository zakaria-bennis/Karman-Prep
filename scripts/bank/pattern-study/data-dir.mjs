// Where the pattern study keeps its data. Readings, tallies, measurements and logs quote real and
// generated question text, so they live outside the repository (the GitHub repo is public).
// Override with PATTERN_STUDY_DATA.
import { homedir } from "node:os";
import { join } from "node:path";
export const DATA =
  process.env.PATTERN_STUDY_DATA ||
  join(homedir(), "Karman-Prep-generation-2026-12-01", "pattern-study-data");
export const dataPath = (...p) => join(DATA, ...p);
