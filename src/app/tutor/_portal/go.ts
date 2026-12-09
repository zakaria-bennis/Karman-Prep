import type { TutorPage } from "./marks";

/** Where a press takes the tutor: a page, a student, a session (with its note open), a class, or one
 *  student's chat. */
export type Where = {
  page?: TutorPage;
  student?: string;
  session?: string;
  note?: boolean;
  class?: string;
  /** On Chat: the student (clerk id) whose chat opens. */
  chatWith?: string;
};
export type Go = (to: Where) => void;
