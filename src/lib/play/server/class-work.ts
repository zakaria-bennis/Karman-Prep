/*
 * Server only. Work the whole class shares (src/lib/school/class-questions.ts): the student answers the
 * questions kept on the assignment, in that order, with the letters everyone else has. A student has one run
 * of it: Start opens it again until it is finished.
 */
import "server-only";
import { loadAdmittedByIds } from "@/lib/assembler/bank";
import { assertQuestionsLeft } from "@/lib/assembler/plan-gate";
import { openView } from "@/lib/assembler/run-picks";
import { findOpenRun, insertRunOnce, loadResponses } from "@/lib/assembler/run-store";
import type { RunView } from "@/lib/assembler/run-types";
import { buildView } from "@/lib/assembler/run-view";
import { MAX_DIFFICULTY } from "@/lib/plans/catalog";
import { SKILL_DOMAINS } from "@/data/curriculum/skill-catalog";
import { untypedAdmin } from "@/lib/school/db";
import { ASSIGNMENT_COLUMNS, isFor, type AssignmentRow } from "@/lib/school/homework";
import { isLive } from "@/lib/school/practice-rules";
import { target72 } from "@/lib/school/skills72";
import { skill72 } from "@/lib/skills/ids72";
import { classScope } from "../class-scope";
import { CLASS_WORK_DONE, HOMEWORK_BACK, PRACTICE_OVER } from "../nothing-to-review";
import { skills72Of } from "./pool72";
import type { Allowed } from "./student-id";

/** The assignment, when it is this student's to do: theirs, shared, still set, in a class they sit in. */
async function assignmentOf(clerkId: string, id: string): Promise<AssignmentRow | null> {
  const db = untypedAdmin();
  const [{ data: a, error }, { data: user, error: unread }] = await Promise.all([
    db
      .from("school_assignments")
      .select(ASSIGNMENT_COLUMNS)
      .eq("id", id)
      .is("cancelled_at", null)
      .maybeSingle(),
    db.from("users").select("id").eq("clerk_id", clerkId).maybeSingle(),
  ]);
  if (error || unread) throw new Error("Homework could not be loaded");
  const row = a as AssignmentRow | null;
  if (!row?.question_ids?.length || !user || !isFor(row, user.id as string)) return null;
  const [seat, open] = await Promise.all([
    db
      .from("school_seats")
      .select("id")
      .eq("class_id", row.class_id)
      .eq("student_user_id", user.id as string)
      .is("removed_at", null)
      .limit(1),
    db.from("school_classes").select("id").eq("id", row.class_id).is("archived_at", null).limit(1),
  ]);
  if (seat.error || open.error) throw new Error("Homework could not be loaded");
  return seat.data?.length && open.data?.length ? row : null;
}

export async function startClassWork(
  clerkId: string,
  assignmentId: string,
  allowed?: Allowed
): Promise<RunView> {
  const scope = classScope(assignmentId);
  const [a, open] = await Promise.all([
    assignmentOf(clerkId, assignmentId),
    findOpenRun(clerkId, "practice-set", scope),
    allowed,
  ]);
  if (!a) throw new Error(HOMEWORK_BACK);
  // a practice in class opens while the class is in it
  if (a.practice_started_at && !isLive(a, Date.now())) throw new Error(PRACTICE_OVER);
  if (open) return openView(open, await loadResponses(open.id));
  const access = await assertQuestionsLeft(clerkId);
  // the teacher chose these: they are looked up, never dropped by the pool's variant rule or its level
  const bank = await loadAdmittedByIds(a.question_ids!, MAX_DIFFICULTY, false, { separate: false });
  const ids = a.question_ids!.filter((id) => bank.snapshots.has(id));
  if (!ids.length) throw new Error("No distinct approved questions are available");
  const items = new Map(bank.items.map((i) => [i.id, i]));
  const skill =
    a.kind === "skill_practice" ? skill72(target72(a.target_id ?? "") ?? "") : undefined;
  const title = skill?.name ?? SKILL_DOMAINS.find((d) => d.id === a.target_id)?.label ?? "Homework";
  // a Domain quiz moves the level of whichever skill each question is on
  const skills: Record<string, { s: string; d: string }> = {};
  if (!skill) {
    const filed = await skills72Of(
      ids.map((id) => ({ questionId: id, catalogSkillId: items.get(id)!.skillId }))
    );
    for (const [id, s] of filed) if (s) skills[id] = { s: s.id, d: s.domain };
  }
  const { run, made } = await insertRunOnce({
    studentId: clerkId,
    kind: "practice-set",
    // one run of it a student: two tabs at once are handed the same one
    runKey: `practice-set:${scope}`,
    scope,
    form: {
      title,
      grading: "instant",
      sections: [
        {
          key: "main",
          title,
          subject: items.get(ids[0])?.section ?? "reading",
          seconds: null,
          questionIds: ids,
        },
      ],
      play: {
        mode: "set",
        ...(skill ? { skillId: skill.id } : { skills }),
        practiceSet: access.practiceSet,
      },
    },
    snapshots: ids.map((id) => bank.snapshots.get(id)!),
    sequence: ids,
    items: bank.items,
  });
  if (made) return buildView(run, []);
  if (run.completedAt) throw new Error(CLASS_WORK_DONE);
  return openView(run, await loadResponses(run.id));
}
