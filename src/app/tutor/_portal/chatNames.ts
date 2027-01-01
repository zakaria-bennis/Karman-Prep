import type { RosterStudent, StudentName, TutorClass } from "@/lib/tutor-portal/types";

/** Chat names a student by first name and last initial. Two of the tutor's who would read the same go by their whole
 *  name, as on Students, and by their class too where even that is the same. By Clerk id; empty for most tutors. */
export function chatNames(
  students: readonly (StudentName & Partial<Pick<RosterStudent, "cohortId">>)[],
  classes: readonly Pick<TutorClass, "id" | "name">[]
): Map<string, string> {
  const short = (s: StudentName) => {
    const last = s.name.startsWith(s.first) ? s.name.slice(s.first.length).trim() : "";
    return `${s.first} ${last.slice(0, 1)}`.toLowerCase();
  };
  const count = (of: (s: StudentName) => string) => {
    const n = new Map<string, number>();
    for (const s of students) n.set(of(s), (n.get(of(s)) ?? 0) + 1);
    return (s: StudentName) => (n.get(of(s)) ?? 0) > 1;
  };
  const alike = count(short);
  const same = count((s) => s.name.toLowerCase());
  const place = (id: string | null) =>
    id === null ? "Private" : classes.find((c) => c.id === id)?.name;
  return new Map(
    students.filter(alike).map((s) => {
      const where = same(s) && s.cohortId !== undefined ? place(s.cohortId) : undefined;
      return [s.clerkId, where ? `${s.name}, ${where}` : s.name];
    })
  );
}
