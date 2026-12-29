// What a tutor's own Zoom needs before Karman can fetch each session's transcript, read from Zoom's API once it is
// connected (./zoom-check.ts). In the order the setup goes through them (tutor/_portal/setup-steps.ts). Pure, so it
// is unit-tested. API fields: GET /users/me type (1 Basic), GET /users/me/settings recording.cloud_recording,
// recording.recording_audio_transcript, recording.auto_recording ("cloud").

export type ZoomSetting = "plan" | "cloud" | "transcript" | "auto";

/** The parts of Zoom's answers this reads; anything missing reads as not known. */
export interface ZoomFacts {
  user?: { type?: number } | null;
  settings?: {
    recording?: {
      cloud_recording?: boolean;
      recording_audio_transcript?: boolean;
      auto_recording?: string;
    };
  } | null;
}

export const ZOOM_RECORDING = "https://zoom.us/profile/setting?tab=recording";
export const ZOOM_PLANS = "https://zoom.us/pricing";
export const CONNECT = "/api/tutor/link/zoom/start";

/** Each on, off, or null when Zoom has not said. */
export function zoomSettings(facts: ZoomFacts | null): { key: ZoomSetting; on: boolean | null }[] {
  const rec = facts?.settings?.recording;
  const type = facts?.user?.type;
  const auto = rec?.auto_recording;
  return [
    { key: "plan", on: type === undefined ? null : type !== 1 },
    { key: "cloud", on: rec?.cloud_recording ?? null },
    { key: "transcript", on: rec?.recording_audio_transcript ?? null },
    { key: "auto", on: auto === undefined ? null : auto === "cloud" },
  ];
}
