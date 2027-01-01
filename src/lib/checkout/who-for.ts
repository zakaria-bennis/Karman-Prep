import "server-only";
/*
 * Every new account starts as a student's. Someone who made one and went straight to a plan was never asked who they
 * are, so a parent's purchase made them a student and put the plan on their own account (2027-01-01). Before the
 * payment opens, an account that nobody has told us about is asked once (/checkout/who).
 */
import { studentInUse } from "@/lib/parent/account";
import { untypedAdmin } from "@/lib/school/db";

/** Whether to ask: a student account with no answer, no portal opened, no parent or class, and no plan or practice.
 *  Never throws: a failed read asks nothing, as before. */
export async function unknownBuyer(clerkId: string): Promise<boolean> {
  try {
    const db = untypedAdmin();
    const { data: me, error } = await db
      .from("users")
      .select(
        "id, role, goal_sat_score, sat_test_date, onboarding_completed_at, student_settings(welcomed_at)"
      )
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (error) throw error;
    // no record yet: made a moment ago, on the way here
    if (!me) return true;
    const settings = me.student_settings as
      | { welcomed_at: string | null }
      | { welcomed_at: string | null }[]
      | null;
    const welcomed = (Array.isArray(settings) ? settings[0] : settings)?.welcomed_at;
    if (me.role !== "student" || me.goal_sat_score || me.sat_test_date) return false;
    if (me.onboarding_completed_at || welcomed) return false;
    const [parents, classes] = await Promise.all([
      db.from("parent_student_links").select("student_user_id").eq("student_user_id", me.id),
      db.from("cohort_members").select("user_id").eq("user_id", me.id),
    ]);
    if (parents.error) throw parents.error;
    if (classes.error) throw classes.error;
    if (parents.data?.length || classes.data?.length) return false;
    return !(await studentInUse(clerkId));
  } catch (e) {
    console.error("[checkout] who is buying could not be read", e);
    return false;
  }
}
