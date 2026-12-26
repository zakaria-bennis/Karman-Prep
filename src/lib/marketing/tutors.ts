// The tutors pictured on the home page (TutorArc.tsx, and TutorMoon.tsx on a phone) and the About page (AboutWho.tsx): real people, shown by first name and last initial
// (founder, 2026-12-23). The name is what pops up when that tutor is at the top of the arc.

export interface TutorPhoto {
  /** A path under public/. */
  src: string;
  /** First name and last initial. */
  name: string;
  /** What this tutor is, once the founder has said: one of the names in the "Tutors" section of
   *  site-copy.ts ("PhD students", "Professors", ...). It then shows under the name, for one person, with
   *  its line: "Professor. Teaching is already the day job." Never guessed. The line says "he" or "she",
   *  as this one person is (founder, 2026-12-25), so a second person of a kind needs a `line` of their own. */
  kind?: string;
  /** A line of this tutor's own under the name, in place of the kind's. */
  line?: string;
  /** Who started Karman: the About page opens its people with this one (AboutWho.tsx). */
  founder?: true;
}

const photo = (file: string) => `/site/tutors/people/${file}.webp`;

/** In the order they stand on the arc: the third is the first to reach the top. */
export const TUTOR_PHOTOS: TutorPhoto[] = [
  { src: photo("yeamin-a"), name: "Yeamin A.", kind: "Published writers" },
  { src: photo("sarah-d"), name: "Sarah D.", kind: "Peer-reviewed researchers" },
  {
    src: photo("zakaria-b"),
    name: "Zakaria B.",
    line: "Founder. Top 1% on the SAT.",
    founder: true,
  },
  { src: photo("mohammed-a"), name: "Mohammed A.", kind: "Professors" },
  { src: photo("zaynab-b"), name: "Zaynab B.", line: "Scored a perfect 1600 on the SAT." },
  { src: photo("zeeshawn-w"), name: "Zeeshawn W.", kind: "Medical students" },
];

/** The founder, on the About page and at the end of each guide. */
export const FOUNDER_SHOWN = TUTOR_PHOTOS.find((t) => t.founder)!;

/** Where the founder stands in the list: the one who is up first on a phone (TutorMoon.tsx). */
export const FOUNDER_AT = TUTOR_PHOTOS.findIndex((t) => t.founder);

/** The tutors as the home page shows them. `kinds` are the pairs [name, line] of the "Tutors" section's words. */
export const tutorsShown = (kinds: [string, string][]) =>
  TUTOR_PHOTOS.map(({ src, name, kind, line }) => {
    const words = kinds.find(([k]) => k === kind);
    return { src, name, line: line ?? (words && `${words[0].replace(/s$/, "")}. ${words[1]}`) };
  });
