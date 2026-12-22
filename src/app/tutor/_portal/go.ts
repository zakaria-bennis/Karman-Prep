import type { TutorPage } from "./marks";

/** Where a press takes the tutor: a page, a student, a session, a class, one student's chat, or
 *  Chat's statuses with one open. */
export type Where = {
  page?: TutorPage;
  student?: string;
  session?: string;
  class?: string;
  /** On Chat: the student (clerk id) whose chat opens. */
  chatWith?: string;
  /** On Chat: the Statuses view, and the session (bookings.id) whose status is open. */
  view?: "statuses";
  status?: string;
  /** Missed questions gone through in the session just ended, for its status's draft. */
  reviewed?: number;
};
export type Go = (to: Where) => void;
