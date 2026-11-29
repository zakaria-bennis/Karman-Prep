// What a tutor's own Zoom needs before Karman can fetch each session's transcript (founder,
// 2026-11-30: "we just have to make sure that the tutor has that enabled and is all set up").
// One line each, in the order of the set-up guide (SetupGuide.tsx), ready or not. Read from Zoom's
// API once Zoom is connected (./zoom.ts zoomSetup); until then each line but "connected" is
// unknown and the guide lets the tutor go through the steps by hand. Pure, so it is unit-tested.
//
// Zoom's wording, from its help centre (support.zoom.com, checked 2026-11-30): Settings, Recording
// tab, "Cloud Recording" (KB0063923); "Advanced cloud recording settings", "Create audio
// transcript", Pro or higher (KB0065911); "Automatic recording", "Record in the cloud"
// (KB0067954). API fields (not yet tried against a real account): GET /users/me type (1 Basic),
// GET /users/me/settings recording.cloud_recording, recording.recording_audio_transcript,
// recording.auto_recording ("cloud"); GET /users/me/recordings for the test meeting.

export type SetupState = "ready" | "off" | "unknown";
export type SetupKey = "plan" | "cloud" | "transcript" | "auto" | "connected" | "test";

export interface SetupLine {
  key: SetupKey;
  label: string;
  state: SetupState;
  /** Where the tutor does it. */
  fix: { label: string; href: string } | null;
}

/** The parts of Zoom's answers this reads; anything missing reads as unknown. */
export interface ZoomFacts {
  user?: { type?: number } | null;
  settings?: {
    recording?: {
      cloud_recording?: boolean;
      recording_audio_transcript?: boolean;
      auto_recording?: string;
    };
  } | null;
  /** Whether any recording in the last two weeks has its audio transcript. */
  recentTranscript?: boolean | null;
}

export const ZOOM_RECORDING = "https://zoom.us/profile/setting?tab=recording";
export const ZOOM_PLANS = "https://zoom.us/pricing";
export const ZOOM_TEST = "https://zoom.us/start/videomeeting";
export const CONNECT = "/api/tutor/link/zoom/start";

const yes = (v: boolean | undefined | null): SetupState =>
  v === undefined || v === null ? "unknown" : v ? "ready" : "off";

export function setupLines(input: {
  ready: boolean;
  connected: boolean;
  facts: ZoomFacts | null;
}): SetupLine[] {
  const f = input.connected ? input.facts : null;
  const rec = f?.settings?.recording;
  const type = f?.user?.type;
  return [
    {
      key: "plan",
      label: "Paid Zoom plan",
      state: type === undefined ? "unknown" : type === 1 ? "off" : "ready",
      fix: { label: "See Zoom plans", href: ZOOM_PLANS },
    },
    {
      key: "cloud",
      label: "Cloud Recording on",
      state: yes(rec?.cloud_recording),
      fix: { label: "Open Zoom settings", href: ZOOM_RECORDING },
    },
    {
      key: "transcript",
      label: "Create audio transcript on",
      state: yes(rec?.recording_audio_transcript),
      fix: { label: "Open Zoom settings", href: ZOOM_RECORDING },
    },
    {
      key: "auto",
      label: "Records in the cloud on its own",
      state:
        rec?.auto_recording === undefined
          ? "unknown"
          : rec.auto_recording === "cloud"
            ? "ready"
            : "off",
      fix: { label: "Open Zoom settings", href: ZOOM_RECORDING },
    },
    {
      key: "connected",
      label: "Zoom connected to Karman",
      state: input.connected ? "ready" : input.ready ? "off" : "unknown",
      fix: input.ready && !input.connected ? { label: "Connect Zoom", href: CONNECT } : null,
    },
    {
      key: "test",
      label: "One-minute test",
      state: yes(f?.recentTranscript),
      fix: { label: "Start a test meeting", href: ZOOM_TEST },
    },
  ];
}

/** Every line ready: transcripts arrive on their own after each session. */
export const allReady = (lines: readonly SetupLine[]) => lines.every((l) => l.state === "ready");
