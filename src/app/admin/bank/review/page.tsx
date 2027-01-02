// /admin/bank/review: the founder reads every generated question before a student does (his rule).
// Without a skill: every skill with its generated questions and how far his review has come. With
// ?skill= (and ?level=): the next 20 he has not reviewed, in the student's own quiz screen.
// Reading only; his decisions go to generated_question_reviews. The hide switch is untouched.
import type { Metadata } from "next";
import Link from "next/link";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { loadExamQuestions } from "@/lib/exams/questions";
import { adminPage } from "@/lib/admin/portal/guard";
import {
  BATCH,
  LEVELS,
  generatedByLevel,
  loadSkillCounts,
  nextToReview,
  rejectedReviews,
  reviewTotals,
} from "@/lib/admin/portal/bank";
import { gradedShown } from "@/lib/generator/switch";
import { skill72 } from "@/lib/skills/ids72";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import BankTabs from "../BankTabs";
import {
  Chip,
  Empty,
  Figure,
  Figures,
  Meter,
  Pane,
  Row,
  Rows,
  outOf,
  show,
  ui,
  when,
} from "../../_portal/ui";
import { First } from "../../_portal/First";
import { shownOf } from "../../_portal/shown";
import RejectedReviews from "./RejectedReviews";
import ReviewReader from "./ReviewReader";

export const metadata: Metadata = { title: "Review" };
export const dynamic = "force-dynamic";

const REJECTED = "/admin/bank/review?verdict=rejected";

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const sp = await searchParams;
  const skillId = typeof sp.skill === "string" ? sp.skill : null;
  const levelQ = typeof sp.level === "string" ? Number(sp.level) : NaN;
  const level = LEVELS.includes(levelQ as (typeof LEVELS)[number]) ? levelQ : null;
  const skill = skillId ? skill72(skillId) : undefined;

  if (skill) {
    const [ids, byLevel, counts] = await Promise.all([
      nextToReview(skill.id, level),
      generatedByLevel(skill.id),
      loadSkillCounts(),
    ]);
    const found = await loadExamQuestions(ids, { gate: false });
    const items: Array<{
      question: StudentQuizQuestion;
      review: StudentQuizReview;
      level: number | null;
    }> = [];
    for (const id of ids) {
      const f = found.get(id);
      if (!f) continue;
      const { student, answer, review } = f.snapshot;
      items.push({
        question: student,
        level: student.difficulty_level ?? null,
        review: {
          correct_answer: answer.correctAnswer,
          numeric_tolerance: answer.numericTolerance,
          explanation_text: review.explanation_text,
          explanation_per_choice: review.explanation_per_choice,
          desmos_strategy: review.desmos_strategy,
          isCorrect: true,
          studentAnswer: answer.correctAnswer,
        },
      });
    }
    const c = counts.find((x) => x.id === skill.id);
    return (
      <ReviewReader
        skill={{ id: skill.id, name: skill.name, section: skill.section }}
        level={level}
        byLevel={byLevel}
        items={items}
        progress={{ reviewed: c?.reviewed ?? 0, total: c?.generated ?? 0 }}
        batch={BATCH}
      />
    );
  }

  if (sp.verdict === "rejected") {
    const most = shownOf(sp.show);
    const [list, totals] = await Promise.all([rejectedReviews(most), reviewTotals()]);
    const now = Date.now();
    return (
      <div className={ui.stack}>
        <BankTabs here="/admin/bank/review" />
        <Pane title="Rejected" more={["/admin/bank/review", "Back to Review"]}>
          {list ? (
            <>
              <p className={ui.note}>
                No student gets these. Bring one back and it waits to be read again.
              </p>
              <RejectedReviews list={list.map((r) => ({ ...r, when: when(r.at, now) }))} />
              <First n={list.length} of={totals.rejected} path={REJECTED} />
            </>
          ) : (
            <DidntLoad />
          )}
        </Pane>
      </div>
    );
  }

  const [counts, totals, graded] = await Promise.all([
    loadSkillCounts(),
    reviewTotals(),
    gradedShown(),
  ]);
  const withGenerated = counts
    .filter((c) => c.generated > 0)
    .sort((a, b) => b.generated - b.reviewed - (a.generated - a.reviewed));
  const generated = counts.reduce((t, c) => t + c.generated, 0);
  const reviewed = totals.approved + totals.rejected + totals.needs_fixing;

  return (
    <div className={ui.stack}>
      <BankTabs here="/admin/bank/review" />
      <Pane title="Review">
        <Figures n={4}>
          <Figure
            label="Generated"
            value={show(generated)}
            note={graded ? "Graded ones reach students" : "No student gets them"}
            tone={graded ? "warn" : undefined}
          />
          <Figure
            label="Approved"
            value={show(totals.approved)}
            tone={totals.approved ? "good" : undefined}
          />
          <Figure
            label="Needs fixing"
            value={show(totals.needs_fixing)}
            tone={totals.needs_fixing ? "warn" : undefined}
          />
          <Figure
            label="Rejected"
            value={show(totals.rejected)}
            tone={totals.rejected ? "bad" : undefined}
            href={totals.rejected ? REJECTED : undefined}
          />
        </Figures>
        <Meter
          value={generated ? reviewed / generated : 0}
          label={`${outOf(reviewed, generated)} reviewed`}
        />
        <p className={ui.note}>
          {reviewed.toLocaleString("en-US")} of {generated.toLocaleString("en-US")} read. Pick a
          skill to read its questions one after another, as a student sees them.
        </p>
      </Pane>
      <Pane title="Skills">
        {withGenerated.length === 0 ? (
          <Empty title="No generated questions">
            Skills appear here once the generator has made questions for them.
          </Empty>
        ) : (
          <Rows even={108} label="Skills with generated questions">
            {withGenerated.map((c) => {
              const left = Math.max(0, c.generated - c.reviewed);
              return (
                <Row
                  key={c.id}
                  href={`/admin/bank/review?skill=${c.id}`}
                  title={c.name}
                  detail={
                    <span style={{ display: "grid", gap: 6 }}>
                      <span>
                        {c.section === "Math" ? "Math" : "Reading and Writing"},{" "}
                        {outOf(c.reviewed, c.generated)} read, {show(c.approved)} approved
                      </span>
                      <Meter
                        value={c.generated ? c.reviewed / c.generated : 0}
                        label={`${outOf(c.reviewed, c.generated)} read`}
                      />
                    </span>
                  }
                  end={
                    left ? (
                      <Chip>{left.toLocaleString("en-US")} to read</Chip>
                    ) : (
                      <Chip tone="good">Done</Chip>
                    )
                  }
                />
              );
            })}
          </Rows>
        )}
        <p className={ui.note}>
          Your decisions are kept for you; they do not show or hide anything for students. Only
          graded questions can reach students, and only while the switch in{" "}
          <Link className={ui.link} href="/admin/settings">
            Settings
          </Link>{" "}
          is on.
        </p>
      </Pane>
    </div>
  );
}
