// What the application asks: every question, in the order it is asked. Mostly taps, a few typed answers, one short group to
// a screen. Nothing here may be something an employer may not ask: no age beyond "18 or older", nothing about health,
// family, religion or where somebody is from.
export const SECTIONS = {
  about: "About you",
  teaching: "Your teaching",
  how: "How you teach",
  week: "Your week",
  files: "Score and resume",
  videos: "Your videos",
} as const;
export type Section = keyof typeof SECTIONS;

interface Base {
  k: string;
  /** As the applicant reads it. */
  label: string;
  /** As it stands in the last look, where there is less room. */
  short: string;
  optional?: boolean;
  /** Asked only when this is true of the answers so far. */
  when?: { k: string; not: string };
}
export type Field = Base &
  (
    | { kind: "text"; type?: "email" | "tel"; auto?: string; half?: boolean }
    | { kind: "long" }
    | { kind: "one" | "many"; of: readonly string[]; wide?: boolean }
  );
export interface Asked {
  at: string;
  section: Section;
  title: (first: string) => string;
  fields: readonly Field[];
}

export const ASKED = [
  {
    at: "you",
    section: "about",
    title: () => "Let's start with your name",
    fields: [
      {
        k: "first",
        kind: "text",
        label: "First name",
        short: "First name",
        auto: "given-name",
        half: true,
      },
      {
        k: "last",
        kind: "text",
        label: "Last name",
        short: "Last name",
        auto: "family-name",
        half: true,
      },
      { k: "email", kind: "text", type: "email", label: "Email", short: "Email", auto: "email" },
    ],
  },
  {
    at: "reach",
    section: "about",
    title: (first) => (first ? `Good to meet you, ${first}` : "Good to meet you"),
    fields: [
      { k: "phone", kind: "text", type: "tel", label: "Phone", short: "Phone", auto: "tel" },
      { k: "city", kind: "text", label: "City and state", short: "City", auto: "address-level2" },
      {
        k: "zone",
        kind: "one",
        label: "Your time zone",
        short: "Time zone",
        of: ["Eastern", "Central", "Mountain", "Pacific"],
      },
      {
        k: "allowed",
        kind: "one",
        label: "Are you allowed to work in the United States?",
        short: "Allowed to work in the US",
        of: ["Yes", "No"],
      },
    ],
  },
  {
    at: "now",
    section: "about",
    title: () => "What do you do now?",
    fields: [
      {
        k: "now",
        kind: "one",
        label: "Right now I'm",
        short: "Right now",
        of: ["In college", "In graduate school", "A teacher", "In another job"],
        wide: true,
      },
      {
        k: "place",
        kind: "text",
        label: "School or workplace",
        short: "Where",
        auto: "organization",
        optional: true,
      },
    ],
  },
  {
    at: "taught",
    section: "teaching",
    title: () => "How long have you been teaching?",
    fields: [
      {
        k: "years",
        kind: "one",
        label: "Teaching or tutoring",
        short: "Experience",
        of: ["I'm new to it", "Under a year", "1 to 3 years", "Over 3 years"],
        wide: true,
      },
      {
        k: "ages",
        kind: "many",
        label: "Who have you taught?",
        short: "Students",
        of: ["Middle school", "High school", "College"],
        when: { k: "years", not: "I'm new to it" },
      },
      {
        k: "ways",
        kind: "many",
        label: "How?",
        short: "How",
        of: ["One-on-one", "In classes", "Online"],
        when: { k: "years", not: "I'm new to it" },
      },
    ],
  },
  {
    at: "sat",
    section: "teaching",
    title: () => "What would you like to teach?",
    fields: [
      {
        k: "subject",
        kind: "one",
        label: "On the SAT",
        short: "Subject",
        of: ["Reading", "Math", "Both"],
      },
      {
        k: "format",
        kind: "one",
        label: "I'd rather teach",
        short: "Prefers",
        of: ["One-on-one", "A class", "Either"],
      },
      {
        k: "before",
        kind: "one",
        label: "Have you taught the SAT before?",
        short: "Taught the SAT",
        of: ["Yes", "No"],
      },
    ],
  },
  {
    at: "gets",
    section: "how",
    title: () => "Your student says \u201cI\u00a0get\u00a0it,\u201d but they don't",
    fields: [
      {
        k: "gets",
        kind: "long",
        label: "What do you do next?",
        short: "When they say \u201cI get it\u201d",
      },
    ],
  },
  {
    at: "clicked",
    section: "how",
    title: () => "Tell us about a time it clicked",
    fields: [
      {
        k: "clicked",
        kind: "long",
        label: "Who were you helping, and what did you say?",
        short: "A time it clicked",
      },
    ],
  },
  {
    at: "why",
    section: "how",
    title: () => "Why do you want to teach the SAT?",
    fields: [
      { k: "why", kind: "long", label: "In your own words", short: "Why the SAT" },
      {
        k: "heard",
        kind: "one",
        label: "How did you hear about us?",
        short: "Heard about us",
        of: ["Online", "A friend", "My school", "Somewhere else"],
        optional: true,
      },
    ],
  },
  {
    at: "week",
    section: "week",
    title: () => "What does your week look like?",
    fields: [
      {
        k: "hours",
        kind: "one",
        label: "Hours a week",
        short: "Hours a week",
        of: ["Up to 5", "5 to 10", "10 to 20", "Over 20"],
      },
      {
        k: "times",
        kind: "many",
        label: "When you can teach",
        short: "Can teach",
        wide: true,
        of: ["Afternoons", "Evenings", "Saturdays", "Sundays"],
      },
      {
        k: "starts",
        kind: "one",
        label: "When you can start",
        short: "Can start",
        of: ["Right away", "In a month", "Later"],
      },
      {
        k: "stays",
        kind: "one",
        label: "How long you'd like to stay",
        short: "Would stay",
        of: ["A few months", "A year", "Longer"],
      },
    ],
  },
] as const satisfies readonly Asked[];

export type AskedAt = (typeof ASKED)[number]["at"];
export type FieldKey = (typeof ASKED)[number]["fields"][number]["k"];
export const askedAt = (at: string): Asked | undefined => ASKED.find((x) => x.at === at);
