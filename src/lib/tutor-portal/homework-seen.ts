// Whose homework a tutor sees. An outside tutor: what they set, and what the student began by themselves. A Karman
// tutor: all of it.
import type { TutorCaller } from "./access";

type Caller = Pick<TutorCaller, "kind" | "userId">;
type Piece = { assigned_by_user_id: string; student_user_id: string };

/** users.id of the people whose homework for this student it is, or null for everyone's. */
export const settersSeen = (caller: Caller, studentUserId: string): string[] | null =>
  caller.kind === "affiliate" ? [caller.userId, studentUserId] : null;

export const seesHomework = (caller: Caller, h: Piece): boolean =>
  settersSeen(caller, h.student_user_id)?.includes(h.assigned_by_user_id) ?? true;
