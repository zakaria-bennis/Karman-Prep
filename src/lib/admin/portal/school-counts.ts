import "server-only";
/* How many students are seated and how many classes there are in each school: every row is
 * read, a thousand at a time (the database never hands over more at once). */
import { readAllCounted } from "@/lib/db/read-all";
import { adb } from "./db";

export interface SchoolCounts {
  seatsOf: (school: string) => number;
  classesOf: (school: string) => number;
}

/** Null when they could not be read: never shown as 0. */
export async function schoolCounts(): Promise<SchoolCounts | null> {
  const db = adb();
  try {
    const [seats, classes] = await Promise.all([
      readAllCounted<{ school_id: string }>((from, to, count) =>
        db
          .from("school_seats")
          .select("school_id", count)
          .is("removed_at", null)
          .order("id")
          .range(from, to)
      ),
      readAllCounted<{ school_id: string }>((from, to, count) =>
        db
          .from("school_classes")
          .select("school_id", count)
          // a closed class is not one of the school's classes, there or here
          .is("archived_at", null)
          .order("id")
          .range(from, to)
      ),
    ]);
    const bySchool = (all: { school_id: string }[]) => {
      const n = new Map<string, number>();
      for (const { school_id } of all) n.set(school_id, (n.get(school_id) ?? 0) + 1);
      return (school: string) => n.get(school) ?? 0;
    };
    return {
      seatsOf: bySchool(seats),
      classesOf: bySchool(classes),
    };
  } catch (e) {
    console.error("[admin/schools] the seats could not be counted:", e);
    return null;
  }
}
