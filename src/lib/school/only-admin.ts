import { today } from "@/lib/student/homework-model";
import type { UntypedAdmin } from "./db";
import { standingOf } from "./terms";

/** Whether a school would be left with nobody to run it: one with other staff, with students, or that is paid. */
export async function onlySchoolAdmin(db: UntypedAdmin, userId: string): Promise<boolean> {
  const mine = await db.from("school_members").select("school_id, role").eq("user_id", userId);
  if (mine.error) throw new Error(`only admin: ${mine.error.message}`);
  for (const { school_id, role } of (mine.data ?? []) as { school_id: string; role: string }[]) {
    if (role !== "admin") continue;
    const others = await db
      .from("school_members")
      .select("role")
      .eq("school_id", school_id)
      .neq("user_id", userId);
    if (others.error) throw new Error(`only admin: ${others.error.message}`);
    const left = (others.data ?? []) as { role: string }[];
    if (left.some((m) => m.role === "admin")) continue;
    if (left.length > 0) return true;
    // alone there: only its students, or what it has paid for, still count on them
    const seats = await db
      .from("school_seats")
      .select("id")
      .eq("school_id", school_id)
      .is("removed_at", null)
      .limit(1);
    if (seats.error) throw new Error(`only admin: ${seats.error.message}`);
    if (seats.data?.length) return true;
    const school = await db
      .from("schools")
      .select("free_until, paid_at, closed_at")
      .eq("id", school_id)
      .maybeSingle();
    if (school.error) throw new Error(`only admin: ${school.error.message}`);
    const time = school.data as {
      free_until: string;
      paid_at: string | null;
      closed_at: string | null;
    } | null;
    if (
      time &&
      standingOf(
        { until: time.free_until, paidAt: time.paid_at, closedAt: time.closed_at },
        today()
      ) === "paid"
    )
      return true;
  }
  return false;
}
