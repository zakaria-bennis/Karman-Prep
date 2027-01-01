/* The emails the queue gave up on, as the founder reads them: who each was for, what it said, and why it did not go. */
export const GIVEN_UP =
  "id, kind, last_error, given_up_at, to:payload->>to, subject:payload->mail->>subject, student:payload->>studentFullName, address:payload->>studentEmail";

export interface GivenUp {
  id: string;
  kind: string;
  last_error: string | null;
  given_up_at: string;
  /** One of ours (src/lib/mail). */
  to: string | null;
  subject: string | null;
  /** One about a session, which goes to the student, and a copy to their parents. */
  student: string | null;
  address: string | null;
}

const ABOUT: Record<string, string> = {
  booking_confirmation: "A session was booked",
  booking_cancellation: "A session was canceled",
  booking_reschedule: "A session was moved",
};

/** "To Maya Johnson (maya@example.com): A session was moved" */
export function whoAndWhat(e: Omit<GivenUp, "id" | "last_error" | "given_up_at">): string {
  const at = e.to ?? e.address;
  const who = e.student && at ? `${e.student} (${at})` : (e.student ?? at);
  const what = e.subject ?? ABOUT[e.kind] ?? e.kind;
  return who ? `To ${who}: ${what}` : what;
}
