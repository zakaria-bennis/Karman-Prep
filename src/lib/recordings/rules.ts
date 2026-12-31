// The rules of session recordings (founder, 2026-12-30): a private session's video is copied to our own private
// storage and watched in Karman for 3 months. Pure, tested. The work is done in ./hour.ts.

/** How long a family can watch, and how long a transcript is kept. */
export const KEPT_MONTHS = 3;

type Env = Record<string, string | undefined>;
/** The one switch. While it is off nothing is asked of Zoom, and no screen says anything about recordings. */
export const recordingsOn = (env: Env = process.env): boolean => env.SESSION_RECORDINGS === "on";

/** `months` later on the calendar: November 30 and three months is the last day of February. */
export function monthsAfter(ms: number, months = KEPT_MONTHS): number {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) d.setUTCDate(0);
  return d.getTime();
}

export interface ZoomFile {
  id?: string;
  file_type?: string;
  recording_type?: string;
  file_size?: number;
  download_url?: string;
  status?: string;
  recording_start?: string;
  recording_end?: string;
}
export interface Copyable {
  url: string;
  bytes: number;
  seconds: number;
}

/** The view that shows the work and who is speaking, then the next best. */
const VIEWS = [
  "shared_screen_with_speaker_view",
  "shared_screen_with_speaker_view(CC)",
  "shared_screen_with_gallery_view",
  "active_speaker",
  "speaker_view",
  "gallery_view",
  "shared_screen",
];

/** The videos to copy, in order: one view of each recording. Null while Zoom is still making one; `late`: one it
 *  never finished is not waited for any more. */
export function filesOf(
  meetings: readonly { recording_files?: ZoomFile[] }[],
  late = false
): Copyable[] | null {
  const out: Copyable[] = [];
  for (const m of meetings) {
    const videos = (m.recording_files ?? []).filter((f) => f.file_type === "MP4");
    if (!videos.length || videos.some((f) => f.status !== "completed")) {
      if (late) continue;
      return null;
    }
    const view = VIEWS.find((v) => videos.some((f) => f.recording_type === v));
    const mine = videos
      .filter((f) => f.recording_type === (view ?? videos[0].recording_type))
      .sort((a, b) => (a.recording_start ?? "").localeCompare(b.recording_start ?? ""));
    for (const f of mine) {
      if (!f.download_url || !f.file_size) return null;
      const seconds =
        (Date.parse(f.recording_end ?? "") - Date.parse(f.recording_start ?? "")) / 1000;
      out.push({
        url: f.download_url,
        bytes: f.file_size,
        seconds: Math.max(1, Math.round(seconds) || 1),
      });
    }
  }
  return out.length ? out : null;
}

export type RecordingState = "making" | "ready" | "none" | "gone" | "elsewhere";
/** What a screen says of a session's recording. */
export interface RecordingView {
  id: string;
  state: "making" | "failed" | "ready" | "none" | "gone";
  /** When it is deleted. */
  until: string;
}
/** Failed this often, it is said as failed; it is still tried again. */
const FAILED_AT = 3;

export function viewOf(
  row: { id: string; state: RecordingState; tries: number; delete_after: string },
  now: number
): RecordingView | null {
  if (row.state === "elsewhere") return null;
  const over = Date.parse(row.delete_after) <= now;
  const state = over
    ? "gone"
    : row.state === "making" && row.tries >= FAILED_AT
      ? "failed"
      : row.state;
  return { id: row.id, state, until: row.delete_after };
}
