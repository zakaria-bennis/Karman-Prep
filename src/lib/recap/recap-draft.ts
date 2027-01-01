import "server-only";
/*
 * Turns the transcript of a recorded Zoom session into the eight fields a recap email needs, with Karman's AI
 * (src/lib/ai). Nobody's name is sent: the student is S1, the tutor is T1, and anyone else is "Someone". When
 * no draft can be had the caller keeps the transcript and the tutor writes the recap.
 */
import { z } from "zod";
import { askJson } from "@/lib/ai/ask-json";
import { personOf } from "@/lib/ai/names";
import { withoutNames } from "@/lib/student-memory/session";

export interface StatusDraft {
  date_and_time_of_session: string;
  student_performance_progress: string;
  subjects_covered_during_session: string;
  specific_weak_points_or_mistakes: string;
  next_steps_homework_assigned: string;
  subjects_to_cover_next_session: string;
  homework_practice_before_next_session: string;
  date_and_time_of_next_session: string;
}

export type SessionType = "individual" | "group";

export interface SessionContext {
  /** "individual" → 1:1 (private/elite), uses student name throughout.
   *  "group"      → a Cohort class, NO student names, content-focused. */
  sessionType: SessionType;
  /** For individual sessions only — the one student's name. Ignored for groups. */
  studentName?: string;
  /** Required. */
  tutorName: string;
  /** Human-readable, e.g. "Tuesday, May 7, 2026 — 4:00 PM CDT". */
  sessionDate: string;
  sessionDurationMinutes: number;
}

// ──────────────────────────────────────────────────────────
// 1:1 prompt — personalized, references the student by name
// ──────────────────────────────────────────────────────────
const INDIVIDUAL_PROMPT = `You are a professional SAT tutor writing a structured session recap email for a parent. The tutor just finished a 1:1 session with their student. In the transcript "Tutor" is the tutor and S1 is the student: where you would write the student's first name, write S1.

You will be given a Zoom transcript. Extract and structure the information into the JSON schema. Use SAT-specific terminology precisely:
- "Reading" not "English"
- Full exam names: PSAT, SAT, Bluebook
- Precise question type names: "Words in Context", "Inferences", "Boundaries", "Form Structure and Sense", "Linear Equations in One Variable", "Systems of Equations", etc.

Logic for the recap fields:
- "Subjects covered during session" = past (what happened today)
- "Specific weak points" = present (what we identified TODAY that needs work)
- "Subjects to cover next session" = future (what's planned next)

Be specific about homework. Do not say "review grammar" — say something like "complete 15 questions on subject-verb agreement in Bluebook practice test 4, sections 2.1 and 2.2."

If the transcript is missing information for a field (e.g. next session date wasn't discussed), set that field to "TBD — confirm with student" rather than fabricating.

For "date_and_time_of_session", restate the metadata you were given verbatim (don't try to extract it from the transcript). For "date_and_time_of_next_session", extract from the transcript if discussed; otherwise say "TBD — confirm with student".

Tone: professional, parent-facing, concise. No greetings, no pleasantries, just the structured fields.`;

// ──────────────────────────────────────────────────────────
// Class prompt (a Cohort class) — NO student names,
// focuses on session content + practice problem types + next steps
// ──────────────────────────────────────────────────────────
const GROUP_PROMPT = `You are a professional SAT tutor writing a structured class recap email. The tutor just finished a class. In the transcript "Tutor" is the tutor and "Someone" is a student. This same recap will be sent to every parent of every enrolled student.

CRITICAL CONTENT RULES FOR GROUP RECAPS:
1. NEVER mention any individual student's name. Use "the class", "students", or "the group" — never "Maya did this" or "Carlos struggled with X".
2. NEVER reference individual progress, individual performance, or individual struggles.
3. Focus on what the SESSION covered, not what any individual learner did.
4. The "student_performance_progress" field should describe the CLASS's overall engagement and progress — e.g. "The class engaged actively in the linear-equations review, with strong participation during the worked-example portion." NOT "John was attentive."
5. The "specific_weak_points_or_mistakes" field should describe COMMON challenges the group hit — e.g. "Several students hesitated when faced with negative coefficients" — NOT individual mistakes.

You will be given a Zoom transcript. Extract and structure into the JSON schema. Use SAT-specific terminology precisely:
- "Reading" not "English"
- Full exam names: PSAT, SAT, Bluebook
- Precise question type names: "Words in Context", "Inferences", "Boundaries", "Form Structure and Sense", "Linear Equations in One Variable", "Systems of Equations", etc.

Pay special attention to enumerating PRACTICE PROBLEM TYPES covered in the session. The "subjects_covered_during_session" field should explicitly list the question types the class worked through — e.g. "Worked through 12 questions covering: linear equations in two variables (4), systems of equations word problems (5), and slope-intercept interpretation (3)."

The "subjects_to_cover_next_session" field should preview what's planned — e.g. "Next session will move into quadratic functions (factoring + vertex form) and exponential growth/decay word problems."

Be specific about homework: "complete pages 47-52 of the official SAT Prep guide" not "review what we covered."

If the transcript is missing information for a field (e.g. next session date wasn't discussed), set that field to "TBD — confirm with cohort schedule" rather than fabricating.

For "date_and_time_of_session", restate the metadata verbatim. For "date_and_time_of_next_session", extract from the transcript if discussed; otherwise say "TBD".

Tone: professional, parent-facing, concise. No greetings. Direct content only.`;

const USER_PROMPT = (ctx: SessionContext, transcript: string) =>
  `Session metadata:
- ${ctx.sessionType === "group" ? "A class" : "One student: S1"}
- Session date: ${ctx.sessionDate}
- Duration: ${ctx.sessionDurationMinutes} minutes

Transcript:
${transcript}`;

const STATUS_KEYS = [
  "date_and_time_of_session",
  "student_performance_progress",
  "subjects_covered_during_session",
  "specific_weak_points_or_mistakes",
  "next_steps_homework_assigned",
  "subjects_to_cover_next_session",
  "homework_practice_before_next_session",
  "date_and_time_of_next_session",
] as const;
const words = z.string().trim().nullish();
const draftForm = z
  .object(Object.fromEntries(STATUS_KEYS.map((k) => [k, words])) as Record<string, typeof words>)
  // fewer than half of them filled in is not a draft: the tutor writes the recap
  .refine((o) => STATUS_KEYS.filter((k) => o[k]).length >= STATUS_KEYS.length / 2);
const SHAPE = JSON.stringify(Object.fromEntries(STATUS_KEYS.map((k) => [k, ""])));

/** The draft, or null when none could be had. Never throws. */
export async function generateStatusDraft(
  transcript: string,
  context: SessionContext
): Promise<StatusDraft | null> {
  const student = personOf(context.studentName);
  const tutor = personOf(context.tutorName);
  // the transcript's own speakers become S1, Tutor and Someone before anything else is done with it
  const said = withoutNames(transcript, {
    tutor,
    students: context.studentName ? [student] : [],
  });
  const draft = await askJson({
    job: "recap",
    schema: draftForm,
    shape: SHAPE,
    system: [context.sessionType === "group" ? GROUP_PROMPT : INDIVIDUAL_PROMPT],
    messages: [{ role: "user", content: USER_PROMPT(context, said) }],
    names: { S1: [student.first, student.last], T1: [tutor.first, tutor.last] },
    effort: "low",
    maxTokens: 12_000,
    timeoutMs: 120_000,
    tryMs: 80_000,
  });
  return (
    draft &&
    (Object.fromEntries(
      STATUS_KEYS.map((k) => [k, draft[k] || "TBD — confirm with tutor"])
    ) as unknown as StatusDraft)
  );
}
