// The tutors pictured on the home page (TutorArc.tsx): real people, shown by first name and last initial
// (founder, 2026-12-23). The name is what pops up when that tutor is at the top of the arc.

export interface TutorPhoto {
  /** A path under public/. */
  src: string;
  /** First name and last initial. */
  name: string;
  /** What this tutor is, once the founder has said: one of the names in the "Tutors" section of
   *  site-copy.ts ("PhD students", "Professors", ...). Its line then shows under the name. Never guessed. */
  kind?: string;
  /** A line of this tutor's own under the name, in place of the kind's. */
  line?: string;
}

const photo = (file: string) => `/site/tutors/people/${file}.webp`;

/** In the order they stand on the arc: the third is the first to reach the top. */
export const TUTOR_PHOTOS: TutorPhoto[] = [
  { src: photo("yeamin-a"), name: "Yeamin A." },
  { src: photo("sarah-d"), name: "Sarah D." },
  { src: photo("zakaria-b"), name: "Zakaria B.", line: "Founder" },
  { src: photo("mohammed-a"), name: "Mohammed A." },
  { src: photo("zaynab-b"), name: "Zaynab B." },
  { src: photo("zeeshawn-w"), name: "Zeeshawn W." },
];

/** The tutors as the arc shows them. `kinds` are the pairs [name, line] of the "Tutors" section's words. */
export const tutorsShown = (kinds: [string, string][]) =>
  TUTOR_PHOTOS.map(({ src, name, kind, line }) => ({
    src,
    name,
    line: line ?? kinds.find(([k]) => k === kind)?.[1],
  }));
