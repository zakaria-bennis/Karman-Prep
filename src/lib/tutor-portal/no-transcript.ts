// Why a session has no transcript, in a few words and with the way to put it right (founder, 2026-12-30: what was
// taught comes from the session's Zoom transcript, never from a tap or a plan). Without one the status says nothing
// of what was taught, and the tutor reads why. Pure, tested.
import { zoomSettings, type ZoomFacts, type ZoomSetting } from "./zoom-setup";

/** What stands between a tutor's Zoom and its transcripts. */
export type ZoomGap = "off" | "connect" | "lost" | ZoomSetting;
/** The same, or: it has not come yet, there is none for this session, it came and no status was written
 *  from it, or the tutor's AI drafts for today are used. */
export type NoTranscript = ZoomGap | "soon" | "none" | "unwritten" | "limit";

/** Zoom takes a while after a session to write its transcript; after this one is not expected. */
const LATE_MS = 6 * 3_600_000;

export function zoomGap(
  kept: {
    zoom_connected_at: string | null;
    zoom_lost_at?: string | null;
    zoom_check?: ZoomFacts | null;
  } | null,
  /** This tutor can connect Zoom here at all (links.ts, zoomOpenTo). */
  open: boolean
): ZoomGap | null {
  if (!open) return "off";
  if (!kept?.zoom_connected_at) return kept?.zoom_lost_at ? "lost" : "connect";
  // a setting Zoom has not answered about is not said to be off
  return zoomSettings(kept.zoom_check ?? null).find((x) => x.on === false)?.key ?? null;
}

/** Why this session has none. A setting that is off comes after the wait: it may have been on that day. */
export function whyNone(gap: ZoomGap | null, endedIso: string, now: number): NoTranscript {
  if (gap) return gap;
  return now - Date.parse(endedIso) < LATE_MS ? "soon" : "none";
}

export const NO_TRANSCRIPT: Record<NoTranscript, { says: string; fix: string | null }> = {
  off: { says: "Karman can't read Zoom transcripts here yet.", fix: null },
  connect: { says: "Zoom isn't connected.", fix: "Connect Zoom" },
  lost: { says: "Zoom isn't connected any more.", fix: "Connect it again" },
  plan: { says: "Your Zoom plan doesn't record to the cloud.", fix: "Fix it in Account" },
  cloud: { says: "Cloud recording is off in your Zoom.", fix: "Fix it in Account" },
  transcript: { says: "Audio transcripts are off in your Zoom.", fix: "Fix it in Account" },
  auto: { says: "Zoom doesn't record your sessions by itself.", fix: "Fix it in Account" },
  soon: { says: "Zoom hasn't sent the transcript yet. It can take an hour or two.", fix: null },
  none: { says: "Zoom has no recording of this session.", fix: null },
  unwritten: { says: "The transcript is here, but the AI couldn't write from it.", fix: null },
  limit: { says: "That's all the AI drafts for today.", fix: null },
};
