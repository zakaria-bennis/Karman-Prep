// The lesson films: one for each skill, watched before it is listed. films.data.json is written by
// scripts/lessons/build-films.mjs; the files themselves are too big for the repository and stand in the
// site's own storage. A skill with no film gets null, so its page shows none and promises none.
import films from "./films.data.json";

const HOME = "https://images.karmanprep.com/lessons";

export interface LessonFilm {
  video: string;
  /** What is said, for the captions. It comes from another address, so the player asks for it with CORS. */
  captions: string;
  /** A still from the film, shown before it plays. */
  still: string;
  seconds: number;
}

const LIST: Readonly<Record<string, { stamp: string; seconds: number }>> = films;

/** The film for a skill, or null when it has none. */
export function filmFor(skillId: string): LessonFilm | null {
  if (!Object.hasOwn(LIST, skillId)) return null;
  const { stamp, seconds } = LIST[skillId];
  const file = `${HOME}/${skillId}-${stamp}`;
  return { video: `${file}.mp4`, captions: `${file}.vtt`, still: `${file}.jpg`, seconds };
}

/** Every skill that has a film. */
export const FILMED: readonly string[] = Object.keys(LIST);
