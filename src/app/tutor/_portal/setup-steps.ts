// What each step of a tutor's setup says. Menu and button names are the services' own, from their help pages
// (checked 2026-12-29): Zoom KB0063923, KB0065911 and KB0067954 (support.zoom.com) and KB0065290 for Allow;
// Microsoft learn.microsoft.com/entra/identity-platform/application-consent-experience; Apple support 102301.
import { CONNECT, ZOOM_PLANS, ZOOM_RECORDING } from "@/lib/tutor-portal/zoom-setup";

export const CALS = ["google", "microsoft", "apple"] as const;
export type Cal = (typeof CALS)[number];

export interface Step {
  title: string;
  words?: string;
  /** What the tutor presses. None: Karman does this one by itself. */
  button?: string;
  /** Where the button goes; none for Apple's, whose link is made as it is pressed. */
  href?: string;
}

const ZOOM: Step[] = [
  {
    title: "Connect your account",
    words: "Sign in, then press Allow.",
    button: "Connect Zoom",
    href: `${CONNECT}?from=setup`,
  },
  // from here on in the order of zoomSettings (zoom-setup.ts); each is done in a tab of Zoom's
  {
    title: "Get a paid plan",
    words: "Zoom Pro or higher. Then come back here.",
    button: "See Zoom plans",
    href: ZOOM_PLANS,
  },
  {
    title: "Turn on Cloud Recording",
    words: "It's in Settings, under Recording. Then come back here.",
    button: "Open Zoom settings",
    href: ZOOM_RECORDING,
  },
  {
    title: "Turn on Create audio transcript",
    words:
      "It's in Settings, under Recording, in Advanced cloud recording settings. Press Save, then come back here.",
    button: "Open Zoom settings",
    href: ZOOM_RECORDING,
  },
  {
    title: "Turn on Automatic recording",
    words:
      "It's in Settings, under Recording. Choose Record in the cloud, press Save and come back here. It covers meetings you schedule from then on.",
    button: "Open Zoom settings",
    href: ZOOM_RECORDING,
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
        href: "/api/tutor/calendar/google/start?from=setup",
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
        href: "/api/tutor/calendar/microsoft/start?from=setup",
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
