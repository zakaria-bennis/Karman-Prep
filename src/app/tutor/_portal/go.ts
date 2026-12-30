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
  /** On Chat: the parent whose chat opens (familyKey). */
  family?: string;
  /** On Chat, or on a student: the Statuses view. On Chat and Statuses, the session whose status is open. */
  view?: "statuses";
  status?: string;
  /** On Account: the setup, step by step (Setup.tsx). */
  setup?: true;
  /** Missed questions gone through in the session just ended, for its status's draft. */
  reviewed?: number;
};
/** One parent of one student, in the address. */
export const familyKey = (f: { parentId: string; studentId: string }) =>
  `${f.parentId}.${f.studentId}`;
export type Go = (to: Where) => void;
