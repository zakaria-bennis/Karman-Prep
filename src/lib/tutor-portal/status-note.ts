import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** The status as the tutor's note on the student, over the one before. */
export async function keepAsNote(
  d: SupabaseClient,
  of: { tutor_user_id: string; student_user_id: string },
  body: string,
  now: string
): Promise<void> {
  const { data: kept } = await d
    .from("tutor_notes")
    .select("id")
    .eq("tutor_user_id", of.tutor_user_id)
    .eq("student_user_id", of.student_user_id)
    .maybeSingle();
  if (kept)
    await d
      .from("tutor_notes")
      .update({ body, updated_at: now })
      .eq("id", (kept as { id: string }).id);
  else await d.from("tutor_notes").insert({ ...of, body });
}
