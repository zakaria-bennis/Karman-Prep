import type { TutorPage } from "./marks";

/** Where a press takes the tutor: a page, a student, a session (with its note open), or a class. */
export type Where = {
  page?: TutorPage;
  student?: string;
  session?: string;
  note?: boolean;
  class?: string;
};
export type Go = (to: Where) => void;
