// What each step of a tutor's setup says. Menu and button names are the services' own, from their help pages
// (checked 2026-12-29): Zoom KB0063923, KB0065911 and KB0067954 (support.zoom.com) and KB0065290 for Allow;
// Microsoft learn.microsoft.com/entra/identity-platform/application-consent-experience; Apple support 102301.
export type Cal = "google" | "microsoft" | "apple";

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
  { title: "Connect your account", words: "Sign in, then press Allow.", button: "Connect Zoom" },
  // in OFF's order
  {
    title: "Get a paid plan",
    words: "Zoom Pro or higher. Then come back here.",
    button: "See Zoom plans",
    away: true,
  },
  {
    title: "Turn on Cloud Recording",
    words: "It's in Settings, under Recording. Then come back here.",
    button: "Open Zoom settings",
    away: true,
  },
  {
    title: "Turn on Create audio transcript",
    words:
      "It's in Settings, under Recording, in Advanced cloud recording settings. Press Save, then come back here.",
    button: "Open Zoom settings",
    away: true,
  },
  {
    title: "Turn on Automatic recording",
    words:
      "It's in Settings, under Recording. Choose Record in the cloud, press Save and come back here. It covers meetings you schedule from then on.",
    button: "Open Zoom settings",
    away: true,
  },
];

const KARMANS: Step = { title: "Karman adds your sessions" };

export const STEPS: Record<"zoom" | Cal, { use: string; steps: Step[] }> = {
  zoom: {
    use: "Karman writes your statuses from each session's transcript. It doesn't open your recordings or other meetings' transcripts.",
    steps: ZOOM,
  },
  google: {
    use: "Your sessions go in a calendar named Karman.",
    steps: [
      {
        title: "Allow Karman in Google",
        words:
          "Choose the account you teach with. If Google shows a box for the calendar, check it.",
        button: "Connect Google Calendar",
      },
      KARMANS,
    ],
  },
  microsoft: {
    use: "Your sessions go in a calendar named Karman.",
    steps: [
      {
        title: "Allow Karman in Microsoft",
        words:
          "Choose the account you teach with, then press Accept. Microsoft asks for full access, but Karman uses only its own calendar.",
        button: "Connect Outlook",
      },
      KARMANS,
    ],
  },
  apple: {
    use: "Your sessions come through a private link.",
    steps: [
      {
        title: "Subscribe to your sessions",
        words: "On your iPhone, iPad or Mac, press the button, then Subscribe.",
        button: "Add to Apple Calendar",
      },
      { title: "Apple brings them in", words: "New sessions can take a while to show." },
    ],
  },
};

export const CALENDAR =
  "Karman adds your sessions to your calendar and keeps them up to date. It doesn't read your other events.";
