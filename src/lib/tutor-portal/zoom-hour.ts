// The hourly job's part for tutors: a payout that was cut short, then which classes and workshops were held and their pay, then what became of each session that ended, then its transcript, then whether each
// Zoom is still set up as it must be, then the sessions' recordings (off until SESSION_RECORDINGS=on). One after
// the other, so they do not ask Zoom for the same tutor at once. Server only; never throws.
import "server-only";
import { decideSessions } from "@/lib/attendance/decide";
import { decideRooms } from "@/lib/attendance/rooms";
import { recordingsHour } from "@/lib/recordings/hour";
import { payClassesHour } from "@/lib/tutor-pay/classes";
import { tellStuckPayouts } from "@/lib/tutor-pay/stuck";
import { payWorkshopsHour } from "@/lib/tutor-pay/workshops";
import { catchUpTranscripts } from "./zoom-catch-up";
import { checkZooms } from "./zoom-check";

/** The check begins by now even when the transcripts are not done: Cloudflare ends the job at 15 minutes. */
const LONGEST_MS = 12 * 60_000;
/** The recordings have what is left, a minute short of the end. */
const END_MS = 14 * 60_000;

export async function zoomHour() {
  const began = Date.now();
  const payoutsCutShort = await tellStuckPayouts();
  // which classes and workshops were held, by Zoom, before their pay is made
  const roomsDecided = await decideRooms();
  const classesPaid = await payClassesHour();
  const workshopsPaid = await payWorkshopsHour();
  // before the transcripts: a session nobody taught is asked for no status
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
  await recordingsHour(began + END_MS);
  return {
    payoutsCutShort,
    classesPaid,
    workshopsPaid,
    roomsDecided,
    decided,
    transcripts: await read,
    zooms,
  };
}
