// What the application asks: every question, in the order it is asked, as the founder settled them on 2027-01-01
// (prototypes/tutor-application/README.md). One short group to a screen. Nothing here may be something an employer may not
// ask: no age beyond "18 or older", nothing about health, family, religion or where somebody is from.
import { COUNTRIES, findCountry, US } from "./countries";
import { HOURS, STATES } from "./lists";

export const SECTIONS = {
  about: "About you",
  week: "Your week",
  setup: "Your setup",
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
  /** Asked only after this answer to another question. */
  after?: readonly [string, string];
}
export type Field = Base &
  (
    | { kind: "text"; type?: "email" | "tel"; auto?: string; half?: boolean }
    | { kind: "long"; hint: string }
    /** A drop-down. Its name sits inside it, or `beside` it (a short answer), or `above` it (a longer question). */
    | {
        kind: "pick";
        of: readonly string[];
        name?: "beside" | "above";
        /** A long list with a place to type in: what is found for it. */
        find?: (typed: string) => readonly string[];
      }
    | { kind: "week" }
    | { kind: "date" }
  );
export interface Asked {
  at: string;
  section: Section;
  title: string;
  /** What the whole screen asks, where its fields are only names. */
  lead?: string;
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
      {
        k: "country",
        kind: "pick",
        label: "Country you'll teach from",
        short: "Country",
        of: COUNTRIES,
        find: findCountry,
      },
      {
        k: "state",
        kind: "pick",
        label: "State you'll teach from",
        short: "State",
        of: STATES,
        after: ["country", US],
      },
      { k: "phone", kind: "text", type: "tel", label: "Phone", short: "Phone", auto: "tel" },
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
    at: "week",
    section: "week",
    title: "Your week",
    fields: [
      {
        k: "hours",
        kind: "pick",
        label: "Hours you can teach each week",
        short: "Hours a week",
        of: HOURS,
      },
      {
        k: "times",
        kind: "week",
        label: "Which days and times, in your local time?",
        short: "Can teach",
      },
      { k: "starts", kind: "date", label: "Earliest start date", short: "Can start" },
    ],
  },
  {
    at: "setup",
    section: "setup",
    title: "Your setup",
    lead: "Do you have each of these for teaching online?",
    fields: [
      {
        k: "computer",
        kind: "pick",
        label: "Computer",
        short: "Computer",
        of: YES_NO,
        name: "beside",
      },
      {
        k: "camera",
        kind: "pick",
        label: "Camera",
        short: "Camera",
        of: YES_NO,
        name: "beside",
      },
      {
        k: "microphone",
        kind: "pick",
        label: "Microphone",
        short: "Microphone",
        of: YES_NO,
        name: "beside",
      },
      {
        k: "internet",
        kind: "pick",
        label: "Reliable internet",
        short: "Reliable internet",
        of: YES_NO,
        name: "beside",
      },
      {
        k: "tablet",
        kind: "pick",
        label: "Tablet with a pen",
        short: "Tablet with a pen",
        of: YES_NO,
        name: "beside",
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
