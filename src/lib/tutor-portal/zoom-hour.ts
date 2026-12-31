// The hourly job's part for Zoom: what became of each session that ended, then its transcript, then whether each Zoom is still
// set up as it must be. One after the other, so they do not both ask Zoom for the same tutor. Server only; never
// throws.
import "server-only";
import { decideSessions } from "@/lib/attendance/decide";
import { catchUpTranscripts } from "./zoom-catch-up";
import { checkZooms } from "./zoom-check";

/** The check begins by now even when the transcripts are not done: Cloudflare ends the job at 15 minutes. */
const LONGEST_MS = 12 * 60_000;

export async function zoomHour() {
  // first: a session nobody taught is asked for no status
  const decided = await decideSessions();
  const read = catchUpTranscripts().catch((e: unknown) => {
    console.error(
      "[tutor-zoom] the hourly look failed:",
      e instanceof Error ? e.message : "failed"
    );
    return null;
  });
  let late: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([read, new Promise<void>((go) => (late = setTimeout(go, LONGEST_MS)))]);
  clearTimeout(late);
  const zooms = await checkZooms();
  return { decided, transcripts: await read, zooms };
}
