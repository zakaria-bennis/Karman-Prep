// A student's place at a school, for their page in the admin: the classes they sit in and the homework set there.
import { mapSchoolHomework, sortHomework, type HomeworkItem } from "@/lib/admin/student-homework";
import { untypedAdmin } from "@/lib/school/db";
import { listSchoolHomeworkForStudent } from "@/lib/school/homework";

export interface SchoolSeat {
  classId: string;
  name: string;
  school: string;
  joinedAt: string;
}

type One<T> = T | T[] | null;
const one = <T>(x: One<T>): T | null => (Array.isArray(x) ? x[0] : x) ?? null;

export async function loadSchoolSeats(userId: string): Promise<SchoolSeat[]> {
  const { data, error } = await untypedAdmin()
    .from("school_seats")
    .select(
      "class_id, joined_at, class:school_classes!school_seats_class_id_fkey(name), school:schools!school_seats_school_id_fkey(name)"
    )
    .eq("student_user_id", userId)
    .is("removed_at", null)
    .order("joined_at", { ascending: true });
  if (error) throw error;
  type Row = {
    class_id: string;
    joined_at: string;
    class: One<{ name: string }>;
    school: One<{ name: string }>;
  };
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    classId: r.class_id,
    name: one(r.class)?.name ?? "A class",
    school: one(r.school)?.name ?? "A school",
    joinedAt: r.joined_at,
  }));
}

/** What their school's classes set them, beside the homework Karman's own tutors set. */
export async function withSchoolHomework(
  items: readonly HomeworkItem[],
  student: { userId: string; clerkId: string },
  now: Date = new Date()
): Promise<HomeworkItem[]> {
  const set = await listSchoolHomeworkForStudent(student);
  return sortHomework([...items, ...set.map((x) => mapSchoolHomework(x, now))]);
}
