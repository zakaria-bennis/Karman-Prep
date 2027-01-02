// An outside tutor's status, written from Zoom's transcript of the session and the student's own record
// (founder, 2026-12-22: "transcripts are automatically taken from Zoom, and that's all that's needed ...
// they get one generation. If they don't like it, they can change it themselves"). It is written when Zoom
// says the transcript is ready, or when the tutor opens the status before that; once a session, ever.
// Nothing is sent from here. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { within } from "@/lib/quiz/hand-in";
import { createAdminClient } from "@/lib/supabase/server";
import { mayTeach, type TutorCaller } from "./access";
import { codeStatusInput, homeworkFor } from "./code-status";
import { claimOwnStatus, keepOwnStatus, ownSessionById, ownTranscript } from "./own-sessions";
import { skillsNamed } from "./status";
import { writeStatus } from "./status-ai";
import { draftTurn } from "./status-turns";
import { loadStudentView } from "./student";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** The session's status in the founder's way, or null while there is no transcript, or it could not be
 *  written (its one turn is then given back). */
export async function writeOwnStatus(
  tutor: TutorCaller,
  sessionId: string,
  until?: number
): Promise<string | null> {
  const session = await ownSessionById(tutor.userId, sessionId);
  if (!session) return null;
  if (session.written) return session.written;
  if (session.missed) return null;
  if (!process.env.ANTHROPIC_API_KEY || Date.parse(session.end) > Date.now()) return null;
  const asked = ownTranscript(tutor.userId, sessionId);
  const transcript = await (until ? within(asked, until - Date.now(), null) : asked);
  if (!transcript) return null;
  const { data } = await db()
    .from("users")
    .select("clerk_id")
    .eq("id", session.studentId)
    .maybeSingle();
  const clerkId = (data as { clerk_id: string | null } | null)?.clerk_id;
  // written only while the student is on the tutor's code and the plan is on
  if (!clerkId || !(await mayTeach(tutor, clerkId))) return null;
  if ((await draftTurn(tutor.clerkId)) !== "yes" || !(await claimOwnStatus(sessionId))) return null;
  let text: string | null = null;
  try {
    const view = await loadStudentView(tutor, clerkId);
    if (view) {
      const taught = skillsNamed(transcript);
      const at = {
        start: session.start,
        minutes: session.minutes,
        zone: view.code?.zone ?? tutor.zone,
        tutorZone: tutor.zone,
        taught,
        homework: homeworkFor(view, taught).picks,
      };
      const input = codeStatusInput(view, at, tutor.name);
      // the plan is told to the model alone, to look for in what was said
      const planned = taught.length ? undefined : view.plan.map((p) => p.skill).slice(0, 3);
      text = (await writeStatus({ ...input, planned }, transcript, until))?.text ?? null;
    }
  } finally {
    await keepOwnStatus(sessionId, text);
  }
  return text;
}
