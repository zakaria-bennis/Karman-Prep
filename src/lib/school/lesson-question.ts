import "server-only";
/*
 * The one question a teacher can open for the skill Today says to teach. First a question of the
 * class's own homework on that skill, with how many picked what, as the homework page already shows it.
 * Without such homework, one practice question of the skill from the bank, on its own: what students
 * answered in their own practice is never shown (review.ts). The caller has checked the class.
 */
import { loadAdmittedByIds } from "@/lib/assembler/bank";
import { stableHash } from "@/lib/catalog-practice/picker";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { pool72 } from "@/lib/play/server/pool72";
import { sampleOf } from "@/lib/portal/mistake-sample";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { CORE_MAX_DIFFICULTY, PLAN_ENTITLEMENTS } from "@/lib/plans/catalog";
import { weekDays } from "./insights";
import { loadReview, type ReviewQuestion } from "./review";
import type { ClassAssignment, ClassView } from "./roster";
import { DOMAINS72, target72 } from "./skills72";
import { sharedMistake, type SharedMistake } from "./teach";

export interface LessonQuestion {
  question: ReviewQuestion;
  /** The homework it was on; null for a question of the bank. */
  assignmentId: string | null;
  /** The wrong answer many of the class gave on it, when one stands out. */
  same: SharedMistake | null;
}

/** Homework older than this says little about this week. */
const RECENT_DAYS = 14;

/** The class's homework a skill was practiced on, the latest first: the skill's own sets, and the
 *  quizzes of its Domain. */
function homeworkOn(view: ClassView, skillId: string, now: Date): ClassAssignment[] {
  const domain = DOMAINS72.find((d) => d.skills.some((k) => k.id === skillId))?.id;
  const since = new Date(now.getTime() - RECENT_DAYS * 86_400_000).toISOString();
  return view.assignments
    .filter(
      (a) =>
        a.done >= 3 &&
        a.created_at >= since &&
        (a.kind === "skill_practice"
          ? !!a.target_id && target72(a.target_id) === skillId
          : a.kind === "domain_quiz" && a.target_id === domain)
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** The question of the class's homework to teach the skill with: the most missed (by three students at least), and
 *  of two missed by as many the one most missed the same way. Null when the homework holds none. */
export async function questionFromHomework(
  view: ClassView,
  skillId: string,
  skillName: string,
  now: Date
): Promise<LessonQuestion | null> {
  // the latest two are enough, and each is a read of its own
  for (const a of homeworkOn(view, skillId, now).slice(0, 2)) {
    const { questions } = await loadReview(
      a,
      view.students.filter((p) => a.id in p.done)
    );
    const found = questions
      .filter((q) => (a.kind === "skill_practice" || q.skill === skillName) && q.missed.length >= 3)
      .map((question) => ({ question, assignmentId: a.id, same: sharedMistake(question.missed) }))
      .sort(
        (x, y) =>
          y.question.missed.length - x.question.missed.length ||
          (y.same?.count ?? 0) - (x.same?.count ?? 0)
      )[0];
    if (found) return found;
  }
  return null;
}

const plain = (id: string, snap: CatalogDeliverySnapshot): ReviewQuestion => ({
  id,
  math: snap.student.subject === "math",
  skill: null,
  sample: sampleOf(snap, ""),
  asked: 0,
  missed: [],
});

// the questions a school's students practice on themselves
const practiceSet = PLAN_ENTITLEMENTS[SCHOOL_PLAN.studentPlan].pool === "core";

/** One practice question of a skill, of middling difficulty: the same one for a class all week, so it
 *  is still there when the teacher opens it again. Null when the bank has none to give. */
export async function questionFromBank(
  classId: string,
  skillId: string,
  now: Date
): Promise<LessonQuestion | null> {
  // a place in the bank, made from the class; it moves on every Monday
  const monday = weekDays(now).find((d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 1)!;
  const seed = `${classId}:${monday}`;
  const from = `${stableHash(seed).toString(16).padStart(8, "0").slice(0, 8)}${classId.slice(8)}`;
  const { items, snapshots } = await pool72([skillId], CORE_MAX_DIFFICULTY, practiceSet, 24, {
    from,
    seed,
  });
  // choices give a class something to argue about, so a typed answer comes last
  const typed = (id: string) => Number(!snapshots.get(id)?.student.answer_choices?.length);
  const [best] = [...items].sort(
    (a, b) =>
      typed(a.id) - typed(b.id) ||
      Math.abs(a.difficulty - 3) - Math.abs(b.difficulty - 3) ||
      a.id.localeCompare(b.id)
  );
  const snap = best && snapshots.get(best.id);
  return snap ? { question: plain(best.id, snap), assignmentId: null, same: null } : null;
}

/** A question the board was sent to, without who missed it: from the class's homework, or a practice
 *  question of the bank (one held back for an exam is never admitted). */
export async function questionForBoard(
  view: ClassView,
  questionId: string,
  assignmentId: string | null
): Promise<ReviewQuestion | null> {
  if (assignmentId) {
    const a = view.assignments.find((x) => x.id === assignmentId);
    if (!a) return null;
    const { questions } = await loadReview(
      a,
      view.students.filter((p) => a.id in p.done)
    );
    const q = questions.find((x) => x.id === questionId);
    return q ? { ...q, asked: 0, missed: [] } : null;
  }
  const { snapshots } = await loadAdmittedByIds([questionId], CORE_MAX_DIFFICULTY, practiceSet);
  const snap = snapshots.get(questionId);
  return snap ? plain(questionId, snap) : null;
}
