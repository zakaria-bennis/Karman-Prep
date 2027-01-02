// ============================================================
// .ics calendar invite builder for booking emails.
//
// Uses ical-generator 10.x. A session is one event in the reader's
// calendar: the same UID for its whole life, and a higher SEQUENCE
// for each change, or the calendar keeps the old time beside the new.
// ============================================================

import ical, { ICalAttendeeStatus, ICalCalendarMethod, ICalEventStatus } from "ical-generator";

export interface BookingIcsInput {
  /** The booking's own id, never Cal's: Cal gives a session a new one each time it moves. */
  uid: string;
  /** 0 as booked; higher with every change after it. */
  sequence: number;
  studentName: string;
  tutorName: string;
  start: Date;
  end: Date;
  meetingUrl?: string | null;
  organizerEmail: string;
  organizerName?: string;
  /** Whose calendar it is for. */
  attendeeEmail: string;
}

export type IcsMethod = "REQUEST" | "CANCEL";

export function buildBookingIcs(input: BookingIcsInput, method: IcsMethod): string {
  const cal = ical({
    prodId: { company: "Karman", product: "Karman Booking", language: "EN" },
  });

  cal.method(method === "CANCEL" ? ICalCalendarMethod.CANCEL : ICalCalendarMethod.REQUEST);

  // Per spec: "StudentFirstName StudentLastName / TutorFirstName TutorLastName — SAT Prep Session"
  const summary = `${input.studentName} / ${input.tutorName} — SAT Prep Session`;

  cal.createEvent({
    id: input.uid,
    sequence: input.sequence,
    status: method === "CANCEL" ? ICalEventStatus.CANCELLED : ICalEventStatus.CONFIRMED,
    start: input.start,
    end: input.end,
    summary,
    location: input.meetingUrl ?? undefined,
    description: input.meetingUrl ? `Join: ${input.meetingUrl}` : undefined,
    organizer: {
      name: input.organizerName ?? "Karman",
      email: input.organizerEmail,
    },
    // it needs no answer: they booked it themselves
    attendees: [
      { email: input.attendeeEmail, status: ICalAttendeeStatus.NEEDSACTION, rsvp: false },
    ],
  });

  return cal.toString();
}
