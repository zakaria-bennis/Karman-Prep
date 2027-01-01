// What the application asks: every question, in the order it is asked, as the founder approved them on 2026-12-31
// (prototypes/tutor-application/ROUND-4.md). One short group to a screen. Nothing here may be something an employer may not
// ask: no age beyond "18 or older", nothing about health, family, religion or where somebody is from.
import { STATES, ZONES } from "./lists";

export const SECTIONS = {
  about: "About you",
  teach: "What you'd teach",
  week: "Your week",
  setup: "Your setup",
  why: "Why you teach",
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
}
export type Field = Base &
  (
    | { kind: "text"; type?: "email" | "tel"; auto?: string; half?: boolean }
    | { kind: "long"; hint: string }
    /** A drop-down. Its name sits inside it, or `beside` it (a short answer), or `above` it (a longer question). */
    | { kind: "pick"; of: readonly string[]; name?: "beside" | "above" }
    | { kind: "week" }
    | { kind: "date" }
  );
export interface Asked {
  at: string;
  section: Section;
  title: string;
  fields: readonly Field[];
}
const YES_NO = ["Yes", "No"] as const;

export const ASKED = [
  {
    at: "you",
    section: "about",
    title: "Let's start with your name",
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
    title: "Where you are",
    fields: [
      { k: "phone", kind: "text", type: "tel", label: "Phone", short: "Phone", auto: "tel" },
      { k: "state", kind: "pick", label: "State you'll teach from", short: "State", of: STATES },
      { k: "zone", kind: "pick", label: "Time zone", short: "Time zone", of: ZONES },
      {
        k: "allowed",
        kind: "pick",
        label: "Are you authorized to work in the United States?",
        short: "Authorized to work in the US",
        of: YES_NO,
        name: "beside",
      },
      {
        k: "visa",
        kind: "pick",
        label: "Will you need visa sponsorship, now or later?",
        short: "Needs visa sponsorship",
        of: YES_NO,
        name: "beside",
      },
    ],
  },
  {
    at: "teach",
    section: "teach",
    title: "What you'd teach",
    fields: [
      {
        k: "subject",
        kind: "pick",
        label: "SAT section",
        short: "SAT section",
        of: ["Reading and Writing", "Math", "Both"],
      },
      {
        k: "format",
        kind: "pick",
        label: "One-on-one or small classes",
        short: "Would rather teach",
        of: ["One-on-one", "Small classes", "Either"],
      },
    ],
  },
  {
    at: "week",
    section: "week",
    title: "Your week",
    fields: [
      {
        k: "hours",
        kind: "pick",
        label: "Hours you can teach each week",
        short: "Hours a week",
        of: ["Under 5", "5 to 10", "10 to 15", "Over 15"],
      },
      { k: "times", kind: "week", label: "Which days and times?", short: "Can teach" },
      { k: "starts", kind: "date", label: "Earliest start date", short: "Can start" },
    ],
  },
  {
    at: "setup",
    section: "setup",
    title: "Your setup",
    fields: [
      {
        k: "gear",
        kind: "pick",
        label: "Do you have a computer, camera, microphone and reliable internet?",
        short: "Computer, camera, microphone and internet",
        of: YES_NO,
        name: "beside",
      },
      {
        k: "writes",
        kind: "pick",
        label: "What do you write on when you teach online?",
        short: "Writes on",
        of: ["Tablet with a pen", "Touchscreen laptop", "Document camera", "Nothing yet"],
        name: "above",
      },
    ],
  },
  {
    at: "why",
    section: "why",
    title: "Why do you teach?",
    fields: [
      {
        k: "why",
        kind: "long",
        label: "What do you love about teaching?",
        short: "What you love about teaching",
        hint: "3 to 5 sentences",
      },
    ],
  },
  {
    at: "helped",
    section: "why",
    title: "A student you helped",
    fields: [
      {
        k: "helped",
        kind: "long",
        label: "What were they stuck on, what did you do, and what changed?",
        short: "A student you helped",
        hint: "3 to 5 sentences. Helping a classmate counts.",
      },
    ],
  },
  {
    // the two files come first on this screen (Application.tsx)
    at: "files",
    section: "files",
    title: "Your score and resume",
    fields: [
      {
        k: "extra",
        kind: "long",
        label: "Anything your resume doesn't show?",
        short: "Not on the resume",
        hint: "",
        optional: true,
      },
      {
        k: "heard",
        kind: "pick",
        label: "How did you hear about us?",
        short: "Heard about us",
        of: [
          "Online search",
          "Social media",
          "A friend",
          "My school",
          "A job board",
          "Somewhere else",
        ],
        optional: true,
        name: "above",
      },
    ],
  },
] as const satisfies readonly Asked[];

export type AskedAt = (typeof ASKED)[number]["at"];
export type FieldKey = (typeof ASKED)[number]["fields"][number]["k"];
export const askedAt = (at: string): Asked | undefined => ASKED.find((x) => x.at === at);
