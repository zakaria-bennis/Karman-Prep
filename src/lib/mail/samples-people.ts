/* The emails about who someone works with (people-news.ts), for samples.ts. All made up. */
import {
  accountDeletedPayer,
  accountDeletedTutor,
  chatPaused,
  requestDeclined,
  seatEnded,
  classJoined,
  studentLeft,
  tutorGiven,
} from "./people-news";
import type { Row } from "./samples";
import { URL } from "./samples-tutor";

const FROM = "mail/runs/people.ts";
const DELETED = "account/deleted-told.ts";
const student = "Maya";

export const PEOPLE_ROWS: Row[] = [
  [
    "student",
    "Sessions",
    "new-tutor",
    "You give them a Private tutor, or change it",
    FROM,
    tutorGiven({ student: null, tutor: "Theo", was: "Elena", url: URL }),
  ],
  [
    "student",
    "Money",
    "seat-ended",
    "Their tutor or school takes them off, and they have no other plan",
    FROM,
    seatEnded({ by: "Lincoln High School", school: true, url: URL }),
  ],
  [
    "parent",
    "Sessions",
    "new-tutor",
    "You give their student a Private tutor, or change it",
    FROM,
    tutorGiven({ student, tutor: "Theo", was: "Elena", url: URL }),
  ],
  [
    "parent",
    "Starting",
    "request-declined",
    "A student says no to their request to connect",
    FROM,
    requestDeclined({ student, url: URL }),
  ],
  [
    "parent",
    "Money",
    "account-deleted",
    "The student they pay for is deleted",
    DELETED,
    accountDeletedPayer({ student, stillOpen: true }),
  ],
  [
    "tutor",
    "Karman tutors",
    "class-joined",
    "You place a student in their class",
    FROM,
    classJoined({ student, className: "Cohort 1200 to 1400", url: URL }),
  ],
  [
    "tutor",
    "Karman tutors",
    "student-left",
    "Their student gets another tutor, or leaves their class",
    FROM,
    studentLeft({ student, className: null, url: URL }),
  ],
  [
    "tutor",
    "Karman tutors",
    "chat-paused",
    "Their student's chat is paused",
    FROM,
    chatPaused({ student, url: URL }),
  ],
  [
    "tutor",
    "Karman tutors",
    "account-deleted",
    "Their student's account is deleted",
    DELETED,
    accountDeletedTutor({ student, url: URL }),
  ],
];
