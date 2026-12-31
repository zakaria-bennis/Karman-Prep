/** The accounts of people who teach: Karman's tutors and schools' teachers and admins ("tutor"), and outside tutors.
 *  Their portals show no student's plan, so none is ever sold to them. */
export const STAFF_ROLES: ReadonlySet<string> = new Set(["tutor", "affiliate_tutor"]);
