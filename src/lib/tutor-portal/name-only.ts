import type { Person } from "./load";
import { firstNameOr, fullNameOr } from "./person-name";
import type { RosterStudent } from "./types";

/** A student as an outside tutor whose plan is off has them (access.ts, mayTeach): the name, and nothing of their
 *  work. It is not read, so it is not sent to the page either. */
export const nameOnly = (p: Person): RosterStudent => ({
  id: p.id,
  clerkId: p.clerk_id,
  name: fullNameOr(p, "Student"),
  first: firstNameOr(p, "Student"),
  track: "code",
  cohortId: null,
  predicted: null,
  week: 0,
  lastActive: null,
  flags: 0,
  homeworkOpen: 0,
  homeworkLate: 0,
  homework: "off",
  slip: null,
  slipFrom: null,
  away: null,
  nextAt: null,
  testDate: null,
});
