// What each step of a tutor's setup says. Menu and button names are the services' own, from their help pages
// (checked 2026-12-29): Zoom KB0063923, KB0065911 and KB0067954 (support.zoom.com) and KB0065290 for Allow;
// Microsoft learn.microsoft.com/entra/identity-platform/application-consent-experience; Apple support 102301.
import type { Cal } from "./model";

export interface Step {
  title: string;
  words?: string;
  /** What the tutor presses. None: Karman does this one by itself. */
  button?: string;
  /** Done in a tab of Zoom's, so Karman looks again when the tutor is back. */
  away?: true;
}

/** Where the setup can be opened. */
export const PLACES = [
  "zoom",
  "checking",
  "fix",
  "calendar",
  "google",
  "microsoft",
  "apple",
  "done",
] as const;
export type At = (typeof PLACES)[number];

export const OFF = ["plan", "cloud", "transcript", "auto"] as const;
export type Off = (typeof OFF)[number];

const ZOOM: Step[] = [
  {
    title: "Connect your account",
    words: "Sign in to Zoom, then press Allow.",
    button: "Connect Zoom",
  },
  // in OFF's order
  {
    title: "Have a paid plan",
    words: "Cloud Recording comes with Zoom Pro or higher.",
    button: "See Zoom plans",
    away: true,
  },
  {
    title: "Turn on Cloud Recording",
    words: "In Zoom, open Settings, then Recording. Turn on Cloud Recording.",
    button: "Open Zoom settings",
    away: true,
  },
  {
    title: "Turn on Create audio transcript",
    words:
      "In Zoom, open Settings, then Recording. Under Advanced cloud recording settings, check Create audio transcript. Press Save.",
    button: "Open Zoom settings",
    away: true,
  },
  {
    title: "Turn on Automatic recording",
    words:
      "In Zoom, open Settings, then Recording. Turn on Automatic recording, choose Record in the cloud and press Save. It covers meetings you schedule from then on.",
    button: "Open Zoom settings",
    away: true,
  },
];

const KARMANS: Step = { title: "Karman adds your sessions" };

export const STEPS: Record<"zoom" | Cal, { use: string; steps: Step[] }> = {
  zoom: {
    use: "Karman gets the written transcript of each session and uses it to write the status for you. It does not open your recordings or the transcripts of your other meetings.",
    steps: ZOOM,
  },
  google: {
    use: "Karman puts your sessions in a calendar of its own, named Karman. It cannot see your other calendars.",
    steps: [
      {
        title: "Allow Karman in Google",
        words:
          "Choose the Google account you teach with, then allow Karman to make its calendar. If Google shows a box for it, check the box.",
        button: "Connect Google Calendar",
      },
      KARMANS,
    ],
  },
  microsoft: {
    use: "Karman puts your sessions in a calendar of its own, named Karman. It does not read your other events.",
    steps: [
      {
        title: "Allow Karman in Microsoft",
        words:
          "Choose the Microsoft account you teach with, then press Accept. Microsoft asks for full access to your calendars. Karman uses only the one it makes.",
        button: "Connect Outlook",
      },
      KARMANS,
    ],
  },
  apple: {
    use: "Your sessions show in Apple Calendar through a private link. Karman sees nothing in your calendar and never asks for your Apple password.",
    steps: [
      {
        title: "Subscribe to your sessions",
        words: "Do this on your iPhone, iPad or Mac. Press the button, then press Subscribe.",
        button: "Add to Apple Calendar",
      },
      {
        title: "Apple brings in your sessions",
        words:
          "Apple decides how often it looks for changes, so a new session can take a while to show.",
      },
    ],
  },
};

export const CALENDAR =
  "Karman adds your sessions to your calendar, and changes them there when you move or cancel one. It does not read your other events.";
