// The tutor's statuses, for Chat's Statuses view (founder, 2026-12-20: option B, side by side, under
// the Chat tab). Every Private session that has ended falls in one of three lists:
//   review   not sent yet: its draft is written (by the model when Zoom's transcript came, or on
//            first open), or it is written when opened. The most urgent first (rules.ts noteDue).
//   waiting  not sent, no draft yet, the tutor's Zoom is connected and the session ended under two
//            hours ago: Zoom's transcript usually comes within the hour, and the draft with it.
//   sent     sent in the last 14 days, the newest first.
// One not sent stays for as long as Pay lists it, as on Today. groupStatuses is pure, so it is unit-tested
// (status-list.test.ts).
import { notTaught } from "@/lib/attendance/rules";
import { byUrgency, LISTED_DAYS, noteDue } from "./rules";

export interface StatusRow {
  id: string;
  who: string;
  studentId: string;
  start: string;
  end: string;
  status: string;
  sent: boolean;
  sentAt: string | null;
  /** Who wrote the kept draft: the model ("auto"), the tutor, or none yet. */
  draft: "auto" | "tutor" | null;
  fromTranscript: boolean;
}

export interface StatusItem extends StatusRow {
  /** ms left to send it; negative once late; null once sent. */
  left: number | null;
}

export interface StatusLists {
  review: StatusItem[];
  waiting: StatusItem[];
  sent: StatusItem[];
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const WAIT_FOR_ZOOM_MS = 2 * HOUR;

export function groupStatuses(
  rows: readonly StatusRow[],
  nowMs: number,
  zoom: boolean
): StatusLists {
  const out: StatusLists = { review: [], waiting: [], sent: [] };
  for (const r of rows) {
    if (notTaught(r.status)) continue;
    const end = Date.parse(r.end);
    if (Number.isNaN(end) || end > nowMs) continue;
    if (r.sent) {
      if (Date.parse(r.sentAt ?? r.end) > nowMs - 14 * DAY) out.sent.push({ ...r, left: null });
      continue;
    }
    const left = noteDue(r.end, false, nowMs);
    if (left === null || end <= nowMs - LISTED_DAYS * DAY) continue;
    if (!r.draft && zoom && nowMs - end < WAIT_FOR_ZOOM_MS) out.waiting.push({ ...r, left });
    else out.review.push({ ...r, left });
  }
  out.review.sort((a, b) => byUrgency(a.left ?? 0, b.left ?? 0));
  out.waiting.sort((a, b) => a.end.localeCompare(b.end));
  out.sent.sort((a, b) => (b.sentAt ?? b.end).localeCompare(a.sentAt ?? a.end));
  return out;
}
