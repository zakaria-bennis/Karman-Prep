// The lesson films: one for each skill, watched before it is listed. films.data.json is written by
// scripts/lessons/build-films.mjs. A film has a number of its own, so a skill can change its name or its ID
// and only its line here changes. Safe in the browser: where a film is kept is worked out on the server
// (film-door.ts), which hands it over after the student's plan is checked (film-actions.ts).
import films from "./films.data.json";

export interface FilmEntry {
  /** The film's own number, which says nothing about the skill. */
  film: string;
  /** Changes when the film does. */
  stamp: string;
  seconds: number;
}

const LIST: Readonly<Record<string, FilmEntry>> = films;

/** The film for a skill, or null when it has none, so its page promises none. */
export function filmFor(skillId: string): FilmEntry | null {
  return Object.hasOwn(LIST, skillId) ? LIST[skillId] : null;
}

/** Every skill that has a film. */
export const FILMED: readonly string[] = Object.keys(LIST);
