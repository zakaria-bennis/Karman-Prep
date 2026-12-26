import "server-only";
/* Who stopped the student's daily email (student_email_settings). No row: they get it. */
import { untypedAdmin } from "@/lib/school/db";

export async function stopStudentEmail(userId: string): Promise<void> {
  const { error } = await untypedAdmin()
    .from("student_email_settings")
    .upsert(
      { student_user_id: userId, daily_email: false, updated_at: new Date().toISOString() },
      { onConflict: "student_user_id" }
    );
  if (error) throw error;
}
